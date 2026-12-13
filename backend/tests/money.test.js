// Exact money arithmetic for multi-currency expenses (utils/money.js).
import fc from "fast-check";
import {
  minorUnitOf, toMinor, minorToString, minorToNumber, normalizeRate,
  convertMinor, impliedRate, allocate,
} from "../utils/money.js";

describe("minor units (ISO 4217)", () => {
  test("INR/THB 2, JPY/VND 0, KWD 3, unknown 2", () => {
    expect(minorUnitOf("INR")).toBe(2);
    expect(minorUnitOf("THB")).toBe(2);
    expect(minorUnitOf("JPY")).toBe(0);
    expect(minorUnitOf("VND")).toBe(0);
    expect(minorUnitOf("KWD")).toBe(3);
    expect(minorUnitOf("XYZ")).toBe(2);
  });

  test("toMinor accepts strings and plain numbers, rejects excess precision", () => {
    expect(toMinor("1200", "THB")).toBe(120000n);
    expect(toMinor("1200.5", "THB")).toBe(120050n);
    expect(toMinor(1200.55, "INR")).toBe(120055n);
    expect(toMinor("500", "JPY")).toBe(500n);
    expect(toMinor("1.234", "KWD")).toBe(1234n);
    expect(toMinor("12.345", "INR")).toBeNull();
    expect(toMinor("100.5", "JPY")).toBeNull();
    expect(toMinor("-5", "INR")).toBeNull();
    expect(toMinor("1e3", "INR")).toBeNull();
    expect(toMinor("abc", "INR")).toBeNull();
    expect(toMinor(NaN, "INR")).toBeNull();
    expect(toMinor({}, "INR")).toBeNull();
  });

  test("minorToString pads to the currency's decimals", () => {
    expect(minorToString(5n, "INR")).toBe("0.05");
    expect(minorToString(304800n, "INR")).toBe("3048.00");
    expect(minorToString(1234n, "KWD")).toBe("1.234");
    expect(minorToString(500n, "JPY")).toBe("500");
    expect(minorToNumber(333333n, "INR")).toBe(3333.33);
  });

  test("normalizeRate keeps precision, rejects zero/negative", () => {
    expect(normalizeRate("2.50")).toBe("2.5");
    expect(normalizeRate("0.0033488")).toBe("0.0033488");
    expect(normalizeRate(83.5)).toBe("83.5");
    expect(normalizeRate("0")).toBeNull();
    expect(normalizeRate("-1")).toBeNull();
  });
});

describe("convertMinor: round half up once", () => {
  test("THB 1,200 at 2.50 = INR 3,000", () => {
    expect(convertMinor(120000n, "2.50", "THB", "INR")).toBe(300000n);
  });
  test("across exponents: JPY -> INR and INR -> KWD", () => {
    // 1,000 JPY at 0.5814 INR = 581.40 INR
    expect(convertMinor(1000n, "0.5814", "JPY", "INR")).toBe(58140n);
    // 100.00 INR at 0.0033488 KWD = 0.33488 -> 0.335 KWD
    expect(convertMinor(10000n, "0.0033488", "INR", "KWD")).toBe(335n);
    // 10.00 USD at 155.555 JPY = 1555.55 -> 1556 JPY
    expect(convertMinor(1000n, "155.555", "USD", "JPY")).toBe(1556n);
  });
  test("half rounds up, just under rounds down", () => {
    expect(convertMinor(1n, "0.5", "INR", "INR")).toBe(1n);
    expect(convertMinor(1n, "0.4999", "INR", "INR")).toBe(0n);
  });
  test("implied rate of an actual debit is for display only", () => {
    expect(impliedRate(120000n, "THB", 304800n, "INR")).toBe("2.54");
    expect(impliedRate(300n, "USD", 25000n, "INR")).toBe("83.33333333");
  });
});

describe("allocate: largest remainder, stable ties", () => {
  test("INR 100 / 3 = 33.34 + 33.33 + 33.33 (smallest id gets the extra paisa)", () => {
    const out = allocate(10000n, [{ id: "c", weight: "1" }, { id: "a", weight: "1" }, { id: "b", weight: "1" }]);
    expect(Object.fromEntries(out.map((p) => [p.id, p.minor]))).toEqual({ a: 3334n, b: 3333n, c: 3333n });
  });

  test("worked example: INR 3,048 over four people is 762 each", () => {
    const out = allocate(304800n, ["p", "q", "r", "s"].map((id) => ({ id, weight: "1" })));
    expect(out.every((p) => p.minor === 76200n)).toBe(true);
  });

  test("order of rows does not change who gets what", () => {
    const rows = [{ id: "x", weight: "1" }, { id: "y", weight: "1" }, { id: "z", weight: "1" }];
    const a = allocate(100n, rows);
    const b = allocate(100n, [...rows].reverse());
    const map = (r) => Object.fromEntries(r.map((p) => [p.id, p.minor]));
    expect(map(a)).toEqual(map(b));
  });

  test("decimal and BigInt weights; zero weights get zero", () => {
    const out = allocate(1000n, [{ id: "a", weight: "33.33" }, { id: "b", weight: "66.67" }, { id: "c", weight: "0" }]);
    expect(out.map((p) => p.minor)).toEqual([333n, 667n, 0n]);
    expect(allocate(10n, [{ id: "a", weight: 1n }, { id: "b", weight: 3n }]).map((p) => p.minor)).toEqual([3n, 7n]);
  });

  test("rejects all-zero weights and empty rows", () => {
    expect(() => allocate(100n, [{ id: "a", weight: "0" }])).toThrow();
    expect(() => allocate(100n, [])).toThrow();
  });

  test("property: parts always sum exactly to the total and each is within 1 of its fair share", () => {
    fc.assert(
      fc.property(
        fc.bigInt({ min: 0n, max: 10n ** 12n }),
        fc.array(fc.integer({ min: 0, max: 10000 }), { minLength: 1, maxLength: 12 }).filter((w) => w.some((x) => x > 0)),
        (total, weights) => {
          const rows = weights.map((w, i) => ({ id: `u${String(i).padStart(2, "0")}`, weight: String(w) }));
          const out = allocate(total, rows);
          const W = weights.reduce((a, w) => a + BigInt(w), 0n);
          if (out.reduce((a, p) => a + p.minor, 0n) !== total) return false;
          return out.every((p, i) => {
            const fair = (total * BigInt(weights[i])) / W;
            return p.minor === fair || p.minor === fair + 1n;
          });
        }
      ),
      { numRuns: 500 }
    );
  });
});
