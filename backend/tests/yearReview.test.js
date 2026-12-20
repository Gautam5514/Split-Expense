// The maths behind SplitEase Rewind (utils/yearReview.js): no database.
import { buildYearReview, placeFromGroupName, rewindWindow, safeTimeZone } from "../utils/yearReview.js";

const NOW = new Date("2026-12-20T06:00:00Z");
const G = (id, name, extra = {}) => ({ _id: id, name, groupType: "general", settings: { currency: "INR" }, ...extra });
const bill = (day, extra = {}) => ({
  groupId: "g1", description: "Dinner", amount: 300, paidBy: "me", category: "food", date: new Date(`${day}T08:00:00Z`),
  participants: ["me", "a", "b"], splits: [{ userId: "me", share: 100 }, { userId: "a", share: 100 }, { userId: "b", share: 100 }], ...extra,
});
const settle = (to, amount, extra = {}) => ({
  groupId: "g1", description: "Settlement (Cash)", amount, paidBy: "me", category: "general", date: new Date("2026-06-01T08:00:00Z"),
  participants: [to], splits: [{ userId: to, share: amount }], isSettlement: true, ...extra,
});
const many = (n, day, extra) => Array.from({ length: n }, () => bill(day, extra));
const run = (expenses, over = {}) => buildYearReview({
  userId: "me", name: "Gautam Kumar", year: 2026, now: NOW, groups: [G("g1", "Flat 402")],
  names: new Map([["a", "Aman Verma"], ["b", "Riya"]]), expenses, ...over,
});

describe("year review", () => {
  test("adds up my share, not the whole bill, and leaves settle-ups out", () => {
    const r = run([...many(6, "2026-03-04"), settle("a", 5000), settle("a", 50, { isSettlement: false })]);
    expect(r).toMatchObject({ eligible: true, name: "Gautam", bills: 6, share: 600, days: 1, friends: 2, groups: 1, currency: "INR" });
    expect(r.months.reduce((a, b) => a + b)).toBe(6);
  });

  test("too few bills: says so and sends no numbers", () => {
    const r = run(many(4, "2026-03-04"));
    expect(r).toMatchObject({ eligible: false, bills: 4, minBills: 5 });
    expect(r.share).toBeUndefined();
  });

  test("the year is cut in the person's own time zone", () => {
    const late = bill("2026-03-04", { date: new Date("2025-12-31T20:00:00Z") }); // 1 Jan, 1:30am in India
    expect(run([...many(5, "2026-03-04"), late]).months[0]).toBe(1);
    expect(run([...many(5, "2026-03-04"), late], { tz: "America/New_York" }).bills).toBe(5);
  });

  test("bills dated in the future are not counted yet", () => {
    expect(run([...many(5, "2026-03-04"), bill("2026-12-30")]).bills).toBe(5);
  });

  test("the busiest month and the group behind it", () => {
    const r = run([...many(2, "2026-03-04"), ...many(3, "2026-10-04", { groupId: "goa" }), ...many(1, "2026-10-05")],
      { groups: [G("g1", "Flat 402"), G("goa", "Goa Trip 2026", { groupType: "trip" })] });
    expect(r.topMonth).toEqual({ index: 9, bills: 4, group: { name: "Goa", bills: 3 } });
  });

  test("trips use the planned dates, or first to last bill without them", () => {
    const r = run([...many(3, "2026-10-04", { groupId: "goa" }), bill("2026-05-01", { groupId: "m" }), bill("2026-05-04", { groupId: "m", paidBy: "a" })], {
      groups: [
        G("goa", "Goa Trip", { groupType: "trip", trip: { startDate: new Date("2026-10-02T00:00:00Z"), endDate: new Date("2026-10-07T00:00:00Z") } }),
        G("m", "Manali with friends", { groupType: "trip", trip: { startDate: null, endDate: null } }),
        G("empty", "Never went", { groupType: "trip" }),
      ],
    });
    expect(r.trips).toEqual([{ place: "Manali", month: 4, days: 4 }, { place: "Goa", month: 9, days: 6 }]);
    expect(r).toMatchObject({ tripCount: 2, tripDays: 10, tripPaidPct: 80, title: "trip_captain" });
  });

  test("shows four trips at most, but counts all of them", () => {
    const groups = [1, 2, 3, 4, 5].map((n) => G(`t${n}`, `Trip ${n}`, { groupType: "trip" }));
    const r = run(groups.flatMap((g, k) => many(k + 1, `2026-0${k + 1}-03`, { groupId: g._id })), { groups });
    expect(r.trips).toHaveLength(4);
    expect(r.tripCount).toBe(5);
  });

  test("who I paid the most: only my payments, biggest first, hidden people left out", () => {
    const r = run([...many(5, "2026-03-04"), settle("a", 100), settle("a", 200.1), settle("b", 250), settle("blocked", 9999),
      settle("me", 7777, { paidBy: "a" })]);
    expect(r.payees).toEqual([{ name: "Aman", amount: 300.1, count: 2 }, { name: "Riya", amount: 250, count: 1 }]);
  });

  test("currencies are never added together", () => {
    const r = run([...many(5, "2026-03-04"), bill("2026-04-01", { groupId: "eu", splits: [{ userId: "me", share: 900 }] })],
      { groups: [G("g1", "Flat"), G("eu", "Paris", { settings: { currency: "EUR" } })] });
    expect(r).toMatchObject({ currency: "INR", share: 500, otherCurrencies: 1, bills: 6 });
  });

  test("categories always add up to 100 and the slide goes when nothing was labelled", () => {
    const part = (category, share) => bill("2026-03-04", { category, splits: [{ userId: "me", share }] });
    const r = run([part("food", 1), part("travel", 1), part("rent", 1), part("fuel", 1), part("general", 1), part("shopping", 2)]);
    expect(r.categories).toHaveLength(4);
    expect(r.categories.reduce((s, c) => s + c.pct, 0)).toBe(100);
    expect(r.categories[0].label).toBe("Shopping");
    expect(run(many(6, "2026-03-04", { category: "general" })).categories).toEqual([]);
  });

  test("bills I paid entirely for others add nothing to my share", () => {
    const r = run(many(5, "2026-03-04", { splits: [{ userId: "a", share: 300 }], participants: ["a"] }));
    expect(r).toMatchObject({ share: 0, categories: [], paidPct: 100, title: "bill_boss" });
  });

  test("a deleted group does not break the year", () => {
    expect(run(many(5, "2026-03-04"), { groups: [] })).toMatchObject({ eligible: true, currency: "INR", topMonth: { group: null } });
  });

  test("place names come out of group names", () => {
    expect(placeFromGroupName("Goa Trip 2026")).toBe("Goa");
    expect(placeFromGroupName("  Trip to Manali with friends! ")).toBe("Manali");
    expect(placeFromGroupName("Trip")).toBe("Trip");
    expect(placeFromGroupName("गोवा ट्रिप")).toBe("गोवा ट्रिप");
    expect(placeFromGroupName("")).toBe("Trip");
  });

  test("on from 10 December through 1 January, always about the right year", () => {
    const at = (s) => rewindWindow(new Date(s), "Asia/Kolkata");
    expect(at("2026-12-09T12:00:00Z")).toMatchObject({ year: 2026, open: false });
    expect(at("2026-12-10T12:00:00Z")).toMatchObject({ year: 2026, open: true });
    expect(at("2027-01-01T12:00:00Z")).toMatchObject({ year: 2026, open: true });
    // The last minute of 1 January in India, then the first of 2 January.
    expect(at("2027-01-01T18:29:00Z")).toMatchObject({ year: 2026, open: true });
    expect(at("2027-01-01T18:30:00Z")).toMatchObject({ year: 2026, open: false });
    expect(at("2027-06-01T12:00:00Z")).toMatchObject({ year: 2027, open: false });
  });

  test("comes back by itself every December, about that year", () => {
    for (const y of [2026, 2027, 2028, 2035]) {
      const at = (s) => rewindWindow(new Date(s), "Asia/Kolkata");
      expect(at(`${y}-12-20T12:00:00Z`)).toMatchObject({ year: y, open: true });
      expect(at(`${y + 1}-01-01T12:00:00Z`)).toMatchObject({ year: y, open: true });
      expect(at(`${y + 1}-01-02T12:00:00Z`).open).toBe(false);
      expect(at(`${y + 1}-12-09T12:00:00Z`).open).toBe(false);
    }
  });

  test("a made-up time zone falls back instead of failing", () => {
    expect(safeTimeZone("Nope/Nowhere")).toBe("Asia/Kolkata");
    expect(safeTimeZone(["x"])).toBe("Asia/Kolkata");
    expect(safeTimeZone("Europe/Paris")).toBe("Europe/Paris");
  });
});
