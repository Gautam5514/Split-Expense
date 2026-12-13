// Calendar helpers for multi-currency expenses: dates are plain YYYY-MM-DD
// strings in the trip's time zone, never Date objects with a hidden zone.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isIsoDate = (s) => {
  if (typeof s !== "string" || !DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
export const isValidTimeZone = (tz) => {
  if (typeof tz !== "string" || !tz || tz.length > 64) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
};
/** Today's calendar date (YYYY-MM-DD) in `tz`. */
export const todayIn = (tz, now = new Date()) => {
  const zone = isValidTimeZone(tz) ? tz : "Asia/Kolkata";
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
};
/** Whole days from `a` to `b` (both YYYY-MM-DD). */
export const daysBetween = (a, b) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

