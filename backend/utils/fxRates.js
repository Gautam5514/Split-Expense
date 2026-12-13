// Live exchange rates from free, key-less APIs, cached in memory.
// Primary: open.er-api.com (all our currencies). Fallback: frankfurter.dev
// (ECB rates - no AED/NPR/LKR/VND). Only codes from SUPPORTED_CURRENCIES are
// ever put into a URL, so a client can't steer the request anywhere else.
import { SUPPORTED_CURRENCIES, EXPENSE_CURRENCIES } from "./groupPresets.js";
import { normalizeRate } from "./money.js";
import { isIsoDate, todayIn, daysBetween } from "./fxDates.js";

export { isIsoDate, isValidTimeZone, todayIn, daysBetween } from "./fxDates.js";

const TTL_MS = 6 * 60 * 60 * 1000;
const cache = new Map(); // base -> { rates, fetchedAt, source }

const fetchJson = async (url) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
};

const loadRates = async (base) => {
  try {
    const data = await fetchJson(`https://open.er-api.com/v6/latest/${base}`);
    if (data?.result === "success" && data.rates) return { rates: data.rates, source: "open.er-api.com" };
  } catch { /* try the fallback */ }
  const data = await fetchJson(`https://api.frankfurter.dev/v1/latest?base=${base}`);
  if (!data?.rates) throw new Error("No rates");
  return { rates: { ...data.rates, [base]: 1 }, source: "frankfurter.dev" };
};

// Returns { rate, source, fetchedAt } for 1 `from` = rate `to`.
export const getRate = async (from, to) => {
  if (!SUPPORTED_CURRENCIES.includes(from) || !SUPPORTED_CURRENCIES.includes(to))
    throw Object.assign(new Error("Unsupported currency."), { status: 400 });
  if (from === to) return { rate: 1, source: "identity", fetchedAt: new Date() };

  let entry = cache.get(from);
  if (!entry || Date.now() - entry.fetchedAt > TTL_MS) {
    try {
      const loaded = await loadRates(from);
      entry = { ...loaded, fetchedAt: Date.now() };
      cache.set(from, entry);
    } catch (err) {
      // Serve a stale rate rather than nothing if the APIs are down.
      if (!entry) throw Object.assign(new Error("Exchange rates are unavailable right now. Enter the rate manually."), { status: 503 });
    }
  }
  const rate = Number(entry.rates?.[to]);
  if (!Number.isFinite(rate) || rate <= 0)
    throw Object.assign(new Error("No rate for this currency pair. Enter it manually."), { status: 404 });
  return { rate, source: entry.source, fetchedAt: new Date(entry.fetchedAt) };
};

export const _clearFxCache = () => cache.clear();

// ─────────────────────────────────────────────────────────────────────────────
// Date-based reference rates for multi-currency expenses (Frankfurter v2).
//
//   GET https://api.frankfurter.dev/v2/rates?date=YYYY-MM-DD&base=THB&quotes=INR
//   -> [{ "date": "2026-11-27", "base": "THB", "quote": "INR", "rate": 2.741 }]
//
// `base` is the currency paid, `quote` the group currency: rate 2.741 means
// 1 THB = 2.741 INR. The returned `date` is the observation date; on weekends
// and holidays it is the last published date before the one asked for (never
// later). Only codes from EXPENSE_CURRENCIES and a validated date ever reach
// the URL.

const FRANKFURTER = "https://api.frankfurter.dev/v2/rates";
const RECENT_TTL_MS = 6 * 60 * 60 * 1000; // a newer publication can still land
const OLD_TTL_MS = 30 * 24 * 60 * 60 * 1000; // history doesn't change
const MAX_CACHE = 5000;
const refCache = new Map(); // "frankfurter|THB|INR|2026-11-29" -> { value, expiresAt }

export const fxStats = { providerCalls: 0, providerFailures: 0, cacheHits: 0, unavailable: 0 };

const fxError = (status, code, message) => Object.assign(new Error(message), { status, code });

// The rate exactly as the provider wrote it, so no precision is lost to
// Number parsing (JSON numbers are re-read from the raw text).
const rawRateFor = (text, quote) => {
  const re = new RegExp(`"quote"\\s*:\\s*"${quote}"\\s*,\\s*"rate"\\s*:\\s*([0-9.eE+-]+)`);
  const m = re.exec(text);
  if (!m) return null;
  const raw = m[1];
  if (/e/i.test(raw)) return normalizeRate(Number(raw).toFixed(16).replace(/0+$/, ""));
  return normalizeRate(raw);
};

const fetchProvider = async (url, attempts = 2) => {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      fxStats.providerCalls++;
      const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
      const text = await res.text();
      if (res.status === 404 || res.status === 422) return { status: res.status, text };
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { status: res.status, text };
    } catch (err) {
      lastErr = err;
      fxStats.providerFailures++;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
};

/**
 * Reference rate for 1 `from` in `to` on `requestedDate` (YYYY-MM-DD).
 * Returns { rate: "2.741", effectiveDate, provider, fetchedAt }.
 * Throws { status, code }: FX_UNSUPPORTED, FX_UNAVAILABLE (no published rate
 * on or before the date) or FX_PROVIDER_DOWN.
 */
export const getReferenceRate = async (from, to, requestedDate, { today = null } = {}) => {
  if (!EXPENSE_CURRENCIES.includes(from) || !EXPENSE_CURRENCIES.includes(to))
    throw fxError(400, "FX_UNSUPPORTED", "Unsupported currency.");
  if (!isIsoDate(requestedDate)) throw fxError(400, "FX_BAD_DATE", "Pick a valid date.");
  if (from === to) return { rate: "1", effectiveDate: requestedDate, provider: null, fetchedAt: new Date() };

  const key = `frankfurter|${from}|${to}|${requestedDate}`;
  const hit = refCache.get(key);
  if (hit && hit.expiresAt > Date.now()) { fxStats.cacheHits++; return hit.value; }

  let out;
  try {
    out = await fetchProvider(`${FRANKFURTER}?date=${requestedDate}&base=${from}&quotes=${to}`);
  } catch (err) {
    console.warn(`[fx] provider failed ${from}->${to} ${requestedDate}: ${err.message}`);
    throw fxError(503, "FX_PROVIDER_DOWN", "Exchange rates are unavailable right now. Enter the rate or the amount charged.");
  }
  if (out.status === 422 || out.status === 404)
    throw fxError(422, "FX_UNSUPPORTED", `No exchange rate is published for ${from} to ${to}. Enter it manually.`);

  let rows;
  try { rows = JSON.parse(out.text); } catch { rows = null; }
  const row = Array.isArray(rows) ? rows.find((r) => r?.quote === to && r?.base === from) : null;
  const rate = row ? rawRateFor(out.text, to) : null;
  // Never accept an observation from after the requested day.
  if (!row || !rate || !isIsoDate(row.date) || row.date > requestedDate) {
    fxStats.unavailable++;
    throw fxError(404, "FX_UNAVAILABLE", `No ${from} to ${to} rate is published for ${requestedDate}. Enter the rate or the amount charged.`);
  }

  const value = { rate, effectiveDate: row.date, provider: "frankfurter", fetchedAt: new Date() };
  const recent = daysBetween(requestedDate, today || todayIn("UTC")) <= 3;
  if (refCache.size >= MAX_CACHE) refCache.delete(refCache.keys().next().value);
  refCache.set(key, { value, expiresAt: Date.now() + (recent ? RECENT_TTL_MS : OLD_TTL_MS) });
  return value;
};

export const _clearRefCache = () => refCache.clear();
