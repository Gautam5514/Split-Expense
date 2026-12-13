// Multi-currency helpers for trips. The server prices and freezes every
// conversion (POST /groups/:id/fx/quote, then POST /expenses with fx); this
// file only formats, validates input and remembers the last currency used.
// Keep EXPENSE_CURRENCIES in sync with backend/utils/groupPresets.js.

import { CURRENCIES } from "./groupPresets";

export const EXPENSE_CURRENCIES = [
  ...CURRENCIES,
  "CHF", "HKD", "NZD", "CNY", "KRW", "PHP", "SAR", "QAR", "ZAR", "TRY", "MVR", "BDT", "BTN",
  "KWD", "OMR", "BHD",
];

const MINOR = { JPY: 0, KRW: 0, VND: 0, KWD: 3, BHD: 3, OMR: 3 };
export const minorUnitOf = (c) => MINOR[c] ?? 2;

/** "" when `value` is a valid positive amount for `currency`, else a message. */
export function amountError(value, currency) {
  const s = String(value ?? "").trim();
  if (!s) return "Enter the amount.";
  if (!/^\d+(\.\d+)?$/.test(s)) return "Enter a number.";
  if (!(Number(s) > 0)) return "Amount must be more than 0.";
  const dec = (s.split(".")[1] || "").replace(/0+$/, "").length;
  const exp = minorUnitOf(currency);
  if (dec > exp) return exp === 0 ? `${currency} has no decimals.` : `${currency} allows ${exp} decimals.`;
  return "";
}

export const isValidTimeZone = (tz) => {
  if (!tz) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
};

/** Today as YYYY-MM-DD in `tz` (the trip's calendar). */
export function todayIn(tz) {
  const zone = isValidTimeZone(tz) ? tz : "Asia/Kolkata";
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export const browserTimeZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; }
};

export const TRIP_TIMEZONES = [
  ["Asia/Kolkata", "India"], ["Asia/Bangkok", "Thailand / Vietnam"], ["Asia/Singapore", "Singapore / Malaysia"],
  ["Asia/Dubai", "UAE"], ["Asia/Kathmandu", "Nepal"], ["Asia/Colombo", "Sri Lanka"], ["Indian/Maldives", "Maldives"],
  ["Asia/Jakarta", "Indonesia (Jakarta)"], ["Asia/Makassar", "Bali"], ["Asia/Tokyo", "Japan"], ["Asia/Seoul", "Korea"],
  ["Asia/Hong_Kong", "Hong Kong"], ["Europe/London", "UK"], ["Europe/Paris", "Central Europe"], ["Europe/Istanbul", "Turkey"],
  ["America/New_York", "US East"], ["America/Los_Angeles", "US West"], ["Australia/Sydney", "Sydney"],
];

/** Options for a time-zone <select>, with the browser's zone and the current value included. */
export function timeZoneOptions(current) {
  const list = [...TRIP_TIMEZONES];
  for (const tz of [browserTimeZone(), current]) {
    if (tz && isValidTimeZone(tz) && !list.some(([z]) => z === tz)) list.unshift([tz, tz.replace(/_/g, " ")]);
  }
  return list;
}

/** Display only. `amount` is a number or decimal string. */
export function fmtMoney(amount, currency) {
  const n = Number(amount);
  const exp = minorUnitOf(currency);
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency", currency, currencyDisplay: "code",
      minimumFractionDigits: exp, maximumFractionDigits: exp,
    }).format(Number.isFinite(n) ? n : 0).replace(/ /g, " ");
  } catch {
    return `${currency} ${n}`;
  }
}

export function fmtDate(ymd) {
  if (!ymd) return "";
  const d = new Date(`${ymd}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return ymd;
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d);
}

export const SOURCE_LABEL = {
  frankfurter: "Reference rate",
  manual_rate: "Your rate",
  actual_debit: "Amount charged",
  legacy_client: "Rate at the time",
  same_currency: "Same currency",
};

/** Original amount of an expense as a Number, from fx (exact) or the flat fields. */
export function originalOf(exp) {
  if (exp?.fx?.originalAmountMinor) {
    return { amount: Number(exp.fx.originalAmountMinor) / 10 ** (exp.fx.originalMinorUnit ?? 2), currency: exp.fx.originalCurrency };
  }
  if (exp?.currency && exp?.originalAmount) return { amount: exp.originalAmount, currency: exp.currency };
  return null;
}

// Last expense currency this user picked in this group (per browser).
const lastKey = (groupId, userId) => `splitease:fx:last:${groupId}:${userId || "me"}`;
export function lastCurrency(groupId, userId) {
  try { return localStorage.getItem(lastKey(groupId, userId)) || null; } catch { return null; }
}
export function rememberCurrency(groupId, userId, currency) {
  try { localStorage.setItem(lastKey(groupId, userId), currency); } catch { /* private mode */ }
}

/** Codes from the server that mean "show a fresh preview before saving". */
export const REQUOTE_CODES = ["QUOTE_REQUIRED", "QUOTE_EXPIRED", "QUOTE_MISMATCH", "STALE_RATE_CONFIRM"];
