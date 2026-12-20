/**
 * Multi-currency expenses: price once, freeze, then split.
 *
 *  1. POST /api/groups/:groupId/fx/quote  - prices "THB 1,200 on 2026-11-29"
 *     in the group's settlement currency and returns a short-lived quote.
 *  2. POST /api/expenses with fx: { quoteId, ... } - posts exactly the quoted
 *     numbers, or refuses with a code the client turns into a re-preview.
 *     The server never quietly prices with a rate the user didn't see.
 *
 * Overrides need no provider: "manual_rate" (the group agreed a rate) and
 * "actual_debit" (the card statement shows what was charged in the group
 * currency; that amount is final and the rate is only derived for display).
 * They can be posted inline, which is how offline drafts post.
 *
 * All money math is exact (utils/money.js). The ledger's Number `amount` and
 * `splits` are produced from integer minor units at the very end.
 */
import mongoose from "mongoose";
import FxQuote from "../models/fxQuoteModel.js";
import { EXPENSE_CURRENCIES, SUPPORTED_CURRENCIES } from "../utils/groupPresets.js";
import { getReferenceRate, fxStats } from "../utils/fxRates.js";
import { todayIn, daysBetween, isIsoDate, isValidTimeZone } from "../utils/fxDates.js";
import {
  minorUnitOf, toMinor, minorToString, minorToNumber, normalizeRate,
  convertMinor, impliedRate, allocate, lcm, parseDecimal,
} from "../utils/money.js";

export const QUOTE_TTL_MS = 15 * 60 * 1000;
export const AUTO_ACCEPT_DAYS = 7; // older observations need an explicit OK
export const MAX_GROUP_AMOUNT = 9999999; // same cap as single-currency expenses
const MAX_ORIGINAL_MAJOR = 9999999999n; // VND/IDR bills run large
const MAX_RATE = 1000000;
const OVERRIDE_TYPES = ["manual_rate", "actual_debit"];
const DEFAULT_TZ = "Asia/Kolkata";

export const overrideCounts = { manual_rate: 0, actual_debit: 0 };

const fail = (status, code, message, field) => ({ error: { status, body: { code, message, ...(field && { field }) } } });

export const groupCurrencyOf = (group) => group?.settings?.currency || "INR";
export const tripTimezoneOf = (group) =>
  isValidTimeZone(group?.settings?.tripTimezone) ? group.settings.tripTimezone : DEFAULT_TZ;

/** "THB 1,200.00" style label (plain grouping, no locale symbols). */
const label = (currency, minor) => {
  const s = minorToString(minor, currency);
  const [int, frac] = s.split(".");
  return `${currency} ${int.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${frac ? `.${frac}` : ""}`;
};

/**
 * Validates and prices { amount, currency, date, override } for `group`.
 * Pure apart from the provider lookup. Returns { pricing } or { error }.
 */
export const priceFx = async ({ group, amount, currency, date, override = null, now = new Date() }) => {
  const groupCurrency = groupCurrencyOf(group);
  const tz = tripTimezoneOf(group);
  const today = todayIn(tz, now);
  const cur = String(currency || "").toUpperCase();

  if (!EXPENSE_CURRENCIES.includes(cur)) return fail(400, "FX_UNSUPPORTED", "Unsupported currency.", "currency");
  if (!SUPPORTED_CURRENCIES.includes(groupCurrency))
    return fail(400, "FX_UNSUPPORTED", "This group's currency can't be used for conversions.", "currency");

  const expenseDate = date == null || date === "" ? today : date;
  if (!isIsoDate(expenseDate)) return fail(400, "FX_BAD_DATE", "Pick a valid date.", "date");
  if (expenseDate > today) return fail(400, "FX_FUTURE_DATE", "The expense date can't be in the future.", "date");
  if (expenseDate < "2000-01-01") return fail(400, "FX_BAD_DATE", "Pick a more recent date.", "date");

  const originalMinor = toMinor(amount, cur);
  if (originalMinor === null || originalMinor <= 0n) {
    const exp = minorUnitOf(cur);
    return fail(400, "FX_BAD_AMOUNT",
      exp === 0 ? `Enter a whole ${cur} amount.` : `Enter a positive ${cur} amount with at most ${exp} decimals.`, "amount");
  }
  if (originalMinor > MAX_ORIGINAL_MAJOR * 10n ** BigInt(minorUnitOf(cur)))
    return fail(400, "FX_BAD_AMOUNT", "That amount is too large.", "amount");

  const base = {
    originalCurrency: cur,
    originalMinorUnit: minorUnitOf(cur),
    originalAmountMinor: originalMinor,
    groupCurrency,
    groupMinorUnit: minorUnitOf(groupCurrency),
    requestedDate: expenseDate,
    expenseLocalDate: expenseDate,
    provider: null,
    rateAgeDays: 0,
    needsConfirmation: false,
    overrideReason: null,
  };

  let pricing;
  if (override && typeof override === "object") {
    const type = override.type;
    if (!OVERRIDE_TYPES.includes(type)) return fail(400, "FX_BAD_OVERRIDE", "Unknown override.", "override");
    const reason = override.reason == null ? null : String(override.reason).trim().slice(0, 200) || null;
    if (type === "actual_debit") {
      const groupMinor = toMinor(override.groupAmount, groupCurrency);
      if (groupMinor === null || groupMinor <= 0n)
        return fail(400, "FX_BAD_AMOUNT", `Enter the ${groupCurrency} amount that was charged.`, "groupAmount");
      pricing = {
        ...base, source: "actual_debit", groupAmountMinor: groupMinor, overrideReason: reason,
        rate: cur === groupCurrency ? "1" : impliedRate(originalMinor, cur, groupMinor, groupCurrency),
        effectiveDate: expenseDate,
      };
    } else {
      const rate = normalizeRate(override.rate);
      if (!rate || Number(rate) > MAX_RATE)
        return fail(400, "FX_BAD_RATE", `Enter a valid rate (1 ${cur} = ? ${groupCurrency}).`, "rate");
      pricing = {
        ...base, source: "manual_rate", rate, overrideReason: reason, effectiveDate: expenseDate,
        groupAmountMinor: convertMinor(originalMinor, rate, cur, groupCurrency),
      };
    }
  } else if (cur === groupCurrency) {
    pricing = { ...base, source: "same_currency", rate: "1", groupAmountMinor: originalMinor, effectiveDate: expenseDate };
  } else {
    let ref;
    try {
      ref = await getReferenceRate(cur, groupCurrency, expenseDate, { today });
    } catch (err) {
      return fail(err.status || 503, err.code || "FX_PROVIDER_DOWN", err.message);
    }
    const rate = normalizeRate(ref.rate);
    if (!rate) return fail(502, "FX_PROVIDER_DOWN", "The rate service returned an invalid rate. Enter the rate or the amount charged.");
    const age = daysBetween(ref.effectiveDate, expenseDate);
    pricing = {
      ...base, source: "frankfurter", provider: ref.provider, rate,
      effectiveDate: ref.effectiveDate, rateAgeDays: age, needsConfirmation: age > AUTO_ACCEPT_DAYS,
      groupAmountMinor: convertMinor(originalMinor, rate, cur, groupCurrency),
    };
  }

  if (pricing.groupAmountMinor <= 0n)
    return fail(400, "FX_BAD_AMOUNT", `That's less than the smallest ${groupCurrency} amount.`, "amount");
  if (minorToNumber(pricing.groupAmountMinor, groupCurrency) > MAX_GROUP_AMOUNT)
    return fail(400, "FX_BAD_AMOUNT", `That's more than ${groupCurrency} 99,99,999.`, "amount");
  return { pricing };
};

/** What the client sees for a quote or a posted conversion. */
export const pricingView = (p, extra = {}) => {
  const om = BigInt(p.originalAmountMinor);
  const gm = BigInt(p.groupAmountMinor);
  return {
    originalCurrency: p.originalCurrency,
    originalMinorUnit: p.originalMinorUnit,
    originalAmountMinor: om.toString(),
    originalAmount: minorToString(om, p.originalCurrency),
    groupCurrency: p.groupCurrency,
    groupMinorUnit: p.groupMinorUnit,
    groupAmountMinor: gm.toString(),
    groupAmount: minorToString(gm, p.groupCurrency),
    rate: p.rate,
    source: p.source,
    provider: p.provider || null,
    requestedDate: p.requestedDate,
    effectiveDate: p.effectiveDate,
    rateAgeDays: p.rateAgeDays || 0,
    needsConfirmation: !!p.needsConfirmation,
    overrideReason: p.overrideReason || null,
    display: p.originalCurrency === p.groupCurrency
      ? label(p.groupCurrency, gm)
      : `${label(p.originalCurrency, om)} ≈ ${label(p.groupCurrency, gm)}`,
    ...extra,
  };
};

/** Prices and stores a quote. Returns { quote } (client view) or { error }. */
export const createQuote = async ({ group, userId, amount, currency, date, override, now = new Date() }) => {
  const priced = await priceFx({ group, amount, currency, date, override, now });
  if (priced.error) return priced;
  const p = priced.pricing;
  const doc = await FxQuote.create({
    ...p,
    groupId: group._id,
    userId,
    originalAmountMinor: p.originalAmountMinor.toString(),
    groupAmountMinor: p.groupAmountMinor.toString(),
    quotedAt: now,
    expiresAt: new Date(now.getTime() + QUOTE_TTL_MS),
  });
  return { quote: pricingView(p, { quoteId: String(doc._id), quotedAt: doc.quotedAt, expiresAt: doc.expiresAt }) };
};

const toFxDoc = (p, { quoteId = null, quotedAt = null } = {}) => ({
  originalCurrency: p.originalCurrency,
  originalMinorUnit: p.originalMinorUnit,
  originalAmountMinor: BigInt(p.originalAmountMinor).toString(),
  groupCurrency: p.groupCurrency,
  groupMinorUnit: p.groupMinorUnit,
  groupAmountMinor: BigInt(p.groupAmountMinor).toString(),
  rate: p.rate,
  source: p.source,
  provider: p.provider || null,
  expenseLocalDate: p.expenseLocalDate || p.requestedDate,
  requestedDate: p.requestedDate,
  effectiveDate: p.effectiveDate,
  quotedAt: quotedAt || new Date(),
  quoteId: quoteId ? new mongoose.Types.ObjectId(String(quoteId)) : null,
  overrideReason: p.overrideReason || null,
});

/**
 * Resolves the `fx` block of POST /api/expenses into the frozen conversion.
 *   { quoteId, amount, currency, date, confirmStaleRate? }      quoted
 *   { amount, currency, date, override: { type, rate | groupAmount, reason } }
 * amount/currency/date must match the quote: a quote is for one bill.
 * Returns { fx, groupMinor } or { error: { status, body } }.
 */
export const resolveExpenseFx = async ({ group, userId, input, now = new Date() }) => {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return fail(400, "FX_BAD_REQUEST", "Invalid currency details.");
  const { quoteId, amount, currency, date, override, confirmStaleRate } = input;

  if (override) {
    if (quoteId) return fail(400, "FX_BAD_REQUEST", "Send a quote or an override, not both.");
    const priced = await priceFx({ group, amount, currency, date, override, now });
    if (priced.error) return priced;
    overrideCounts[priced.pricing.source] = (overrideCounts[priced.pricing.source] || 0) + 1;
    return { fx: toFxDoc(priced.pricing), groupMinor: priced.pricing.groupAmountMinor };
  }

  const cur = String(currency || "").toUpperCase();
  // Same currency needs no quote: rate 1, no provider.
  if (cur && cur === groupCurrencyOf(group) && !quoteId) {
    const priced = await priceFx({ group, amount, currency: cur, date, now });
    if (priced.error) return priced;
    return { fx: null, groupMinor: priced.pricing.groupAmountMinor, sameCurrency: priced.pricing };
  }

  if (!quoteId || !mongoose.isValidObjectId(String(quoteId)))
    return fail(409, "QUOTE_REQUIRED", "Preview the converted amount before saving.");
  const q = await FxQuote.findById(String(quoteId)).lean();
  if (!q || String(q.userId) !== String(userId) || String(q.groupId) !== String(group._id))
    return fail(409, "QUOTE_REQUIRED", "Preview the converted amount before saving.");
  if (q.expiresAt.getTime() <= now.getTime())
    return fail(409, "QUOTE_EXPIRED", "That rate preview expired. Check the new amount and save again.");

  // The quote must be for exactly this bill.
  const originalMinor = toMinor(amount, cur);
  const expenseDate = date == null || date === "" ? q.requestedDate : date;
  if (cur !== q.originalCurrency || originalMinor === null || originalMinor.toString() !== q.originalAmountMinor
      || expenseDate !== q.requestedDate || q.groupCurrency !== groupCurrencyOf(group))
    return fail(409, "QUOTE_MISMATCH", "The amount, currency or date changed since the preview. Check the new amount and save again.");
  if (q.needsConfirmation && confirmStaleRate !== true)
    return fail(409, "STALE_RATE_CONFIRM",
      `The latest published rate is from ${q.effectiveDate}, ${q.rateAgeDays} days before this expense. Confirm it or enter a rate.`);

  if (OVERRIDE_TYPES.includes(q.source)) overrideCounts[q.source] = (overrideCounts[q.source] || 0) + 1;
  return { fx: toFxDoc(q, { quoteId: q._id, quotedAt: q.quotedAt }), groupMinor: BigInt(q.groupAmountMinor) };
};

// ── Splitting a frozen group total ──────────────────────────────────────────

const splitError = (message, field = "splits") => ({ error: { status: 400, body: { message, field } } });

/**
 * Splits `groupMinor` among participants with exact largest-remainder
 * allocation. Exact and itemized amounts are in the ORIGINAL currency: they
 * must add up to the original total, then serve as weights for the converted
 * total. Percent and shares are currency-free. Returns
 * { splitType, splits: [{ userId, share }] } or { error }.
 */
export const buildFxSplits = ({
  group, useGroupSplit, splitType, participantIds, payerId,
  exactSplits = [], percentSplits = [], sharesSplits = [], items = [],
  originalMinor, originalCurrency, groupMinor, groupCurrency,
}) => {
  const ids = participantIds.map(String);
  if (!ids.length) return splitError("No participants provided.");
  const inSplit = new Set(ids);
  let type = splitType;
  let rows;

  const checkRows = (list, key, what) => {
    if (!Array.isArray(list) || !list.length) return `${what} splits are required.`;
    const seen = new Set();
    for (const r of list) {
      const id = String(r?.userId ?? "");
      if (!inSplit.has(id)) return `${what} split contains non-participant.`;
      if (seen.has(id)) return `${what} split lists the same member twice.`;
      seen.add(id);
      if (!parseDecimal(r?.[key])) return `${what} split values must be zero or positive numbers.`;
    }
    return null;
  };

  if (useGroupSplit) {
    const ds = group.settings?.defaultSplit;
    const weights = new Map((ds?.weights || []).map((w) => [String(w.userId), Number(w.value) || 0]));
    type = "equal";
    rows = ids.map((id) => ({ id, weight: "1" }));
    if (ds?.type === "shares") {
      const r = ids.map((id) => ({ id, weight: String(weights.has(id) ? weights.get(id) : 1) }));
      if (r.some((x) => Number(x.weight) > 0)) { type = "shares"; rows = r; }
    } else if (ds?.type === "percent" && ids.every((id) => weights.has(id))) {
      const total = ids.reduce((a, id) => a + weights.get(id), 0);
      if (Math.abs(total - 100) < 0.01) { type = "percent"; rows = ids.map((id) => ({ id, weight: String(weights.get(id)) })); }
    }
  } else if (type === "equal") {
    rows = ids.map((id) => ({ id, weight: "1" }));
  } else if (type === "percent") {
    const bad = checkRows(percentSplits, "percent", "Percent");
    if (bad) return splitError(bad);
    const total = percentSplits.reduce((a, s) => a + Number(s.percent), 0);
    if (Math.abs(total - 100) > 0.01) return splitError("Percent splits must sum to 100%.");
    rows = percentSplits.map((s) => ({ id: String(s.userId), weight: String(s.percent) }));
  } else if (type === "shares") {
    const bad = checkRows(sharesSplits, "shares", "Shares");
    if (bad) return splitError(bad);
    rows = sharesSplits.map((s) => ({ id: String(s.userId), weight: String(s.shares) }));
  } else if (type === "exact") {
    const bad = checkRows(exactSplits, "share", "Exact");
    if (bad) return splitError(bad);
    rows = [];
    for (const s of exactSplits) {
      const m = toMinor(s.share, originalCurrency);
      if (m === null) return splitError(`Exact splits must be ${originalCurrency} amounts.`);
      rows.push({ id: String(s.userId), weight: m });
    }
    const sum = rows.reduce((a, r) => a + r.weight, 0n);
    if (sum !== BigInt(originalMinor))
      return splitError(`Exact splits must add up to ${label(originalCurrency, originalMinor)}.`);
  } else if (type === "itemized") {
    if (!Array.isArray(items) || !items.length) return splitError("Add at least one item.", "items");
    if (items.length > 100) return splitError("A bill can have at most 100 items.", "items");
    const parsed = [];
    for (const it of items) {
      const m = toMinor(it?.amount, originalCurrency);
      if (m === null) return splitError(`Item amounts must be ${originalCurrency} amounts.`, "items");
      const who = [...new Set((it?.userIds || []).map(String))];
      if (!who.length) return splitError(`Pick who shared "${it?.name || "an item"}".`, "items");
      if (who.some((id) => !inSplit.has(id))) return splitError("Item split contains non-participant.", "items");
      parsed.push({ m, who });
    }
    const sum = parsed.reduce((a, p) => a + p.m, 0n);
    if (sum !== BigInt(originalMinor))
      return splitError(`Items must add up to ${label(originalCurrency, originalMinor)}.`, "items");
    // Each item is shared equally: weight = itemMinor × (L / k), L = lcm(k).
    const L = parsed.reduce((a, p) => lcm(a, BigInt(p.who.length)), 1n);
    const w = new Map();
    for (const p of parsed) for (const id of p.who) w.set(id, (w.get(id) || 0n) + p.m * (L / BigInt(p.who.length)));
    rows = [...w.entries()].map(([id, weight]) => ({ id, weight }));
  } else {
    return splitError("Invalid splitType.", "splitType");
  }

  let parts;
  try {
    parts = allocate(groupMinor, rows);
  } catch (err) {
    return splitError(err.message);
  }
  // Shares with weight 0 are not part of the bill (matches buildSplits).
  const keep = type === "shares" ? parts.filter((p) => p.minor > 0n) : parts;
  void payerId;
  return {
    splitType: type,
    splits: keep.map((p) => ({
      userId: new mongoose.Types.ObjectId(p.id),
      share: minorToNumber(p.minor, groupCurrency),
    })),
  };
};

/**
 * Re-spreads a new group total over an expense's existing splits, using the
 * current shares as weights. Used when the conversion of a posted expense is
 * corrected (e.g. to the amount actually charged); who is in the split and in
 * what proportion stays the same.
 */
export const reallocateSplits = (splits, newGroupMinor, groupCurrency) => {
  const exp = minorUnitOf(groupCurrency);
  const rows = splits.map((s) => ({
    id: String(s.userId?._id || s.userId),
    weight: BigInt(Math.round(Number(s.share) * 10 ** exp)),
  }));
  if (rows.every((r) => r.weight === 0n)) rows.forEach((r) => { r.weight = 1n; });
  return allocate(newGroupMinor, rows).map((p) => ({
    userId: new mongoose.Types.ObjectId(p.id),
    share: minorToNumber(p.minor, groupCurrency),
  }));
};

/**
 * The splits of an expense whose amount was corrected: same people, same rule.
 * Stored shares are already rounded (100 / 3 = 33.34 + 33.33 + 33.33), so
 * scaling them up would carry the paisa along (3334 / 3333 / 3333 on 10,000).
 * When the shares still match the rule they came from - equal, or the group's
 * own shares / percentages - the rule is applied to the new total. Anything
 * else (exact amounts) keeps its proportions.
 */
export const resplitAmount = ({ expense, group, newMinor, currency }) => {
  const scale = 10 ** minorUnitOf(currency);
  const current = expense.splits.map((s) => ({
    id: String(s.userId?._id || s.userId),
    minor: BigInt(Math.round(Number(s.share) * scale)),
  }));
  const total = current.reduce((a, s) => a + s.minor, 0n);
  const tolerance = BigInt(current.length); // rounding left over from the split

  const ds = group?.settings?.defaultSplit;
  const saved = new Map((ds?.weights || []).map((w) => [String(w.userId), String(Number(w.value) || 0)]));
  let rows = null;
  if (expense.splitType === "equal") rows = current.map((s) => ({ id: s.id, weight: "1" }));
  else if (expense.splitType === "shares" && ds?.type === "shares")
    rows = current.map((s) => ({ id: s.id, weight: saved.get(s.id) ?? "1" }));
  else if (expense.splitType === "percent" && ds?.type === "percent" && current.every((s) => saved.has(s.id)))
    rows = current.map((s) => ({ id: s.id, weight: saved.get(s.id) }));

  if (rows?.some((r) => Number(r.weight) > 0)) {
    const expected = new Map(allocate(total, rows).map((p) => [p.id, p.minor]));
    const followsRule = current.every((s) => {
      const diff = s.minor - expected.get(s.id);
      return (diff < 0n ? -diff : diff) <= tolerance;
    });
    if (followsRule)
      return allocate(newMinor, rows).map((p) => ({
        userId: new mongoose.Types.ObjectId(p.id),
        share: minorToNumber(p.minor, currency),
      }));
  }
  return reallocateSplits(expense.splits, newMinor, currency);
};

/**
 * The frozen conversion of an expense saved through the old contract
 * (client-sent fxRate), so history and exports show it the same way.
 */
export const legacyFxDoc = ({ currency, originalAmount, fxRate, amount, groupCurrency, date }) => {
  try {
    const om = BigInt(Math.round(Number(originalAmount) * 10 ** minorUnitOf(currency)));
    const gm = BigInt(Math.round(Number(amount) * 10 ** minorUnitOf(groupCurrency)));
    const rate = normalizeRate(String(fxRate)) || normalizeRate(Number(fxRate).toFixed(10).replace(/0+$/, ""));
    if (om <= 0n || gm <= 0n || !rate) return null;
    const d = (date ? new Date(date) : new Date()).toISOString().slice(0, 10);
    return {
      originalCurrency: currency, originalMinorUnit: minorUnitOf(currency), originalAmountMinor: om.toString(),
      groupCurrency, groupMinorUnit: minorUnitOf(groupCurrency), groupAmountMinor: gm.toString(),
      rate, source: "legacy_client", provider: null, expenseLocalDate: d, requestedDate: d, effectiveDate: null,
      quotedAt: new Date(), quoteId: null, overrideReason: null,
    };
  } catch {
    return null;
  }
};

export const fxHealth = () => ({ ...fxStats, overrides: { ...overrideCounts } });
export { minorToNumber };
