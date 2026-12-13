/**
 * Exact money arithmetic for multi-currency expenses.
 *
 * Amounts are integer minor units (BigInt), exchange rates are decimal
 * strings. Nothing here goes through a JavaScript Number until the very end,
 * when a group-currency total is handed to the (Number-based) ledger, and
 * that number is built from an exact minor-unit string.
 *
 * Over JSON, minor amounts and rates travel as strings.
 */

// ISO 4217 minor units. Anything not listed uses 2.
const MINOR_UNITS = {
  JPY: 0, KRW: 0, VND: 0, CLP: 0, ISK: 0, UGX: 0, XAF: 0, XOF: 0, PYG: 0,
  IDR: 2, // ISO says 2 even though cash has no sub-unit
  KWD: 3, BHD: 3, OMR: 3, JOD: 3, TND: 3, LYD: 3, IQD: 3,
};

export const minorUnitOf = (currency) => MINOR_UNITS[String(currency || "").toUpperCase()] ?? 2;

const pow10 = (n) => 10n ** BigInt(n);

const DECIMAL_RE = /^(\d{1,18})(?:\.(\d{1,18}))?$/;

/**
 * "1200.5" -> { int: 12005n, scale: 1 }. Numbers are accepted only when their
 * shortest string form is a plain decimal (no exponent). Returns null for
 * anything else, including negatives.
 */
export const parseDecimal = (value) => {
  let s;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0) return null;
    s = String(value);
  } else if (typeof value === "string") {
    s = value.trim();
  } else return null;
  const m = DECIMAL_RE.exec(s);
  if (!m) return null;
  const frac = (m[2] || "").replace(/0+$/, "");
  return { int: BigInt(m[1] + frac), scale: frac.length };
};

/**
 * A user-entered amount in major units -> BigInt minor units, or null when it
 * isn't a positive amount or has more decimals than the currency allows
 * (e.g. 12.345 INR, or 100.5 JPY).
 */
export const toMinor = (value, currency) => {
  const d = parseDecimal(value);
  if (!d) return null;
  const exp = minorUnitOf(currency);
  if (d.scale > exp) return null;
  return d.int * pow10(exp - d.scale);
};

/** BigInt minor units -> "1200.50" (always the currency's full decimals). */
export const minorToString = (minor, currency) => {
  const exp = minorUnitOf(currency);
  const m = BigInt(minor);
  const neg = m < 0n;
  const abs = neg ? -m : m;
  if (exp === 0) return `${neg ? "-" : ""}${abs}`;
  const s = abs.toString().padStart(exp + 1, "0");
  return `${neg ? "-" : ""}${s.slice(0, -exp)}.${s.slice(-exp)}`;
};

/** BigInt minor units -> Number in major units, for the legacy ledger. */
export const minorToNumber = (minor, currency) => Number(minorToString(minor, currency));

/** Normalised decimal string of a rate, or null if not a positive decimal. */
export const normalizeRate = (value) => {
  const d = parseDecimal(value);
  if (!d || d.int === 0n) return null;
  return decimalToString(d);
};

const decimalToString = ({ int, scale }) => {
  if (scale === 0) return int.toString();
  const s = int.toString().padStart(scale + 1, "0");
  return `${s.slice(0, -scale)}.${s.slice(-scale)}`;
};

/** Round-half-up of a positive fraction num/den. */
const divHalfUp = (num, den) => (2n * num + den) / (2n * den);

/**
 * groupMinor = roundHalfUp(originalMinor × rate × 10^(groupExp − originalExp))
 * All exact; `rate` is "1 original = rate group".
 */
export const convertMinor = (originalMinor, rate, fromCurrency, toCurrency) => {
  const r = parseDecimal(rate);
  if (!r || r.int === 0n) throw new Error("Invalid exchange rate.");
  const fromExp = minorUnitOf(fromCurrency);
  const toExp = minorUnitOf(toCurrency);
  const num = BigInt(originalMinor) * r.int * pow10(toExp);
  const den = pow10(r.scale + fromExp);
  return divHalfUp(num, den);
};

/**
 * The rate implied by an actual debit (group total ÷ original total), as a
 * decimal string with `digits` decimals. Shown to people; never used to
 * re-derive the authoritative group amount.
 */
export const impliedRate = (originalMinor, fromCurrency, groupMinor, toCurrency, digits = 8) => {
  const fromExp = minorUnitOf(fromCurrency);
  const toExp = minorUnitOf(toCurrency);
  // (groupMinor / 10^toExp) / (originalMinor / 10^fromExp)
  const num = BigInt(groupMinor) * pow10(fromExp + digits);
  const den = BigInt(originalMinor) * pow10(toExp);
  const q = divHalfUp(num, den);
  return decimalToString({ int: q, scale: digits }).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
};

/**
 * Split `total` minor units across `rows` ({ id, weight }) by largest
 * remainder. Weights may be decimals (strings/numbers) or BigInts; rows with
 * weight 0 get 0. Ties on remainder go to the smaller id, so the result is the
 * same however the rows are ordered. The parts always sum to `total`.
 */
export const allocate = (total, rows) => {
  const T = BigInt(total);
  if (T < 0n) throw new Error("Cannot allocate a negative total.");
  if (!rows.length) throw new Error("No one to split between.");
  const parsed = rows.map((r) => {
    if (typeof r.weight === "bigint") return { id: String(r.id), int: r.weight, scale: 0 };
    const d = parseDecimal(r.weight);
    if (!d) throw new Error("Split weights must be zero or positive numbers.");
    return { id: String(r.id), ...d };
  });
  const scale = Math.max(...parsed.map((p) => p.scale));
  const w = parsed.map((p) => ({ id: p.id, w: p.int * pow10(scale - p.scale) }));
  const W = w.reduce((a, p) => a + p.w, 0n);
  if (W === 0n) throw new Error("At least one person needs a share.");

  const parts = w.map((p) => ({ id: p.id, base: (T * p.w) / W, rem: (T * p.w) % W }));
  let left = T - parts.reduce((a, p) => a + p.base, 0n);
  const order = parts
    .map((p, i) => i)
    .filter((i) => parts[i].rem > 0n)
    .sort((a, b) => {
      const ra = parts[a].rem, rb = parts[b].rem;
      if (ra !== rb) return ra > rb ? -1 : 1;
      return parts[a].id < parts[b].id ? -1 : parts[a].id > parts[b].id ? 1 : 0;
    });
  for (const i of order) {
    if (left === 0n) break;
    parts[i].base += 1n;
    left -= 1n;
  }
  return parts.map((p) => ({ id: p.id, minor: p.base }));
};

const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
export const lcm = (a, b) => (a / gcd(a, b)) * b;
