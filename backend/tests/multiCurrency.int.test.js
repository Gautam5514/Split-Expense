// Multi-currency trip expenses against a REAL MongoDB: quote -> post ->
// split -> reprice -> settle. Skipped unless MONGO_TEST_URI is set:
//   mongod --dbpath /tmp/db --port 27099 &
//   MONGO_TEST_URI=mongodb://127.0.0.1:27099/splitease_test npm run test:int
import { jest } from "@jest/globals";

const URI = process.env.MONGO_TEST_URI;
const d = URI ? describe : describe.skip;

// The provider: { "THB|INR|2026-11-29": { rate, date } } or an Error.
const published = new Map();
const providerCalls = [];
const getReferenceRate = jest.fn(async (from, to, date) => {
  providerCalls.push(`${from}|${to}|${date}`);
  const hit = published.get(`${from}|${to}|${date}`);
  if (hit instanceof Error) throw hit;
  if (!hit) throw Object.assign(new Error("No rate"), { status: 404, code: "FX_UNAVAILABLE" });
  return { rate: hit.rate, effectiveDate: hit.date || date, provider: "frankfurter", fetchedAt: new Date() };
});

jest.unstable_mockModule("../utils/fxRates.js", () => ({
  getRate: jest.fn(), getReferenceRate, fxStats: {},
}));
jest.unstable_mockModule("../index.js", () => ({
  io: { to: () => ({ emit: jest.fn() }), emit: jest.fn() },
  onlineUsers: new Map(),
}));
jest.unstable_mockModule("../config/firebaseAdmin.js", () => ({ default: { auth: () => ({}), messaging: () => ({}) } }));
jest.unstable_mockModule("../utils/ocrService.js", () => ({ runOcr: jest.fn(async () => null) }));
jest.unstable_mockModule("../utils/referralService.js", () => ({ incrementExpenseCount: jest.fn(async () => {}) }));
jest.unstable_mockModule("../utils/emailService.js", () => ({ sendEmail: jest.fn(async () => {}), sendEmailsSafely: jest.fn(async () => {}) }));
jest.unstable_mockModule("../controllers/notificationController.js", () => ({
  createNotification: jest.fn(async () => {}), sendPushToUsers: jest.fn(async () => {}),
}));

const mongoose = (await import("mongoose")).default;
const User = (await import("../models/userModel.js")).default;
const Group = (await import("../models/groupModel.js")).default;
const Expense = (await import("../models/expenseModel.js")).default;
const FxQuote = (await import("../models/fxQuoteModel.js")).default;
const { createGroup } = await import("../controllers/groupController.js");
const { updateGroupSettings } = await import("../controllers/groupExtrasController.js");
const { addExpense, updateExpense, repriceExpenseFx, requestSettlement } = await import("../controllers/expenseController.js");
const { quoteFx } = await import("../controllers/fxController.js");
const { computeGroupBalances, invalidateBalanceCache } = await import("../controllers/balanceController.js");
const { todayIn } = await import("../utils/fxDates.js");

const call = async (fn, { user, params = {}, body = {}, query = {} } = {}) => {
  const res = {
    statusCode: 200, body: undefined, headers: {},
    status(c) { this.statusCode = c; return this; },
    json(b) { this.body = b; return this; },
    send(b) { this.body = b; return this; },
    setHeader(k, v) { this.headers[k] = v; },
  };
  await fn({ user, params, body, query }, res);
  return res;
};
const U = (u) => ({ id: String(u._id), name: u.name });
let n = 0;
const mkUser = async (name) => (await User.create({ name, email: `${name.toLowerCase()}${++n}@fx.io`, firebaseUid: `fx${name}${n}` })).toObject();

d("multi-currency trip expenses (real MongoDB)", () => {
  let priya, a, b, c;

  const trip = async (settings = {}, extraMembers = [a, b, c]) => {
    const r = await call(createGroup, {
      user: U(priya),
      body: { name: `Thailand ${++n}`, groupType: "trip", settings: { currency: "INR", ...settings } },
    });
    expect(r.statusCode).toBe(201);
    await Group.updateOne({ _id: r.body._id }, { $push: { members: { $each: extraMembers.map((m) => m._id) } } });
    return Group.findById(r.body._id).lean();
  };
  const quote = (g, body, user = priya) => call(quoteFx, { user: U(user), params: { groupId: String(g._id) }, body });
  const post = (g, body, user = priya) =>
    call(addExpense, { user: U(user), body: { groupId: String(g._id), description: "Dinner", category: "food", ...body } });
  const sharesOf = (e) => Object.fromEntries(e.splits.map((s) => [String(s.userId?._id || s.userId), s.share]));
  const balances = async (g) => { invalidateBalanceCache(g._id); return (await computeGroupBalances(g._id)).balances; };

  beforeAll(async () => {
    await mongoose.connect(URI);
    await Promise.all([User.deleteMany({}), Group.deleteMany({}), Expense.deleteMany({}), FxQuote.deleteMany({})]);
    await Promise.all([Expense.init(), FxQuote.init(), Group.init()]);
    priya = await mkUser("Priya");
    a = await mkUser("Arjun");
    b = await mkUser("Bela");
    c = await mkUser("Chirag");
  });
  afterAll(async () => { await mongoose.disconnect(); });
  beforeEach(() => { published.clear(); providerCalls.length = 0; });

  test("1. an INR-only group never calls the rate provider", async () => {
    const g = await trip();
    const r = await post(g, { amount: 900 });
    expect(r.statusCode).toBe(201);
    expect(r.body.fx).toBeNull();
    const same = await post(g, { fx: { amount: "300", currency: "INR" } });
    expect(same.statusCode).toBe(201);
    expect(same.body).toMatchObject({ amount: 300, fx: null });
    const q = await quote(g, { amount: "100", currency: "INR" });
    expect(q.body).toMatchObject({ source: "same_currency", rate: "1", groupAmount: "100.00" });
    expect(getReferenceRate).not.toHaveBeenCalled();
  });

  test("worked example: THB 1,200 at 2.50, then the card debit of INR 3,048", async () => {
    const g = await trip({ defaultExpenseCurrency: "THB", tripTimezone: "Asia/Bangkok" });
    expect(g.settings).toMatchObject({ currency: "INR", defaultExpenseCurrency: "THB", tripTimezone: "Asia/Bangkok" });
    published.set("THB|INR|2026-11-29", { rate: "2.50" });

    const q = await quote(g, { amount: "1200", currency: "THB", date: "2026-11-29" });
    expect(q.statusCode).toBe(201);
    expect(q.body).toMatchObject({
      originalAmount: "1200.00", groupAmount: "3000.00", groupAmountMinor: "300000", rate: "2.5",
      source: "frankfurter", requestedDate: "2026-11-29", effectiveDate: "2026-11-29",
      display: "THB 1,200.00 ≈ INR 3,000.00", needsConfirmation: false,
    });

    const r = await post(g, { fx: { quoteId: q.body.quoteId, amount: "1200", currency: "THB", date: "2026-11-29" } });
    expect(r.statusCode).toBe(201);
    expect(r.body.amount).toBe(3000);
    expect(Object.values(sharesOf(r.body))).toEqual([750, 750, 750, 750]);
    expect(r.body).toMatchObject({ currency: "THB", originalAmount: 1200, fxRate: 2.5 }); // older builds read these
    expect(r.body.fx).toMatchObject({ originalAmountMinor: "120000", groupAmountMinor: "300000", expenseLocalDate: "2026-11-29" });
    expect(new Date(r.body.date).toISOString()).toBe("2026-11-29T12:00:00.000Z");

    // Bank shows INR 3,048 all-in; the group agrees to use it.
    const fix = await call(repriceExpenseFx, {
      user: U(priya), params: { expenseId: String(r.body._id) },
      body: { override: { type: "actual_debit", groupAmount: "3048", reason: "Card statement incl. fees" } },
    });
    expect(fix.statusCode).toBe(200);
    expect(fix.body.amount).toBe(3048);
    expect(Object.values(sharesOf(fix.body))).toEqual([762, 762, 762, 762]);
    expect(fix.body.fx).toMatchObject({ source: "actual_debit", groupAmountMinor: "304800", rate: "2.54", overrideReason: "Card statement incl. fees" });
    expect(fix.body.revisions).toHaveLength(1);
    expect(fix.body.revisions[0]).toMatchObject({ kind: "fx_reprice", before: { amount: 3000 }, after: { amount: 3048 } });
    expect(String(fix.body.lastEditedBy)).toBe(String(priya._id));

    const bal = await balances(g);
    expect(bal[String(priya._id)]).toBeCloseTo(2286, 2);
    for (const m of [a, b, c]) expect(bal[String(m._id)]).toBeCloseTo(-762, 2);

    // 7. A newer FX quote and a label edit do not move the posted amount.
    published.set("THB|INR|2026-11-29", { rate: "2.80" });
    await quote(g, { amount: "1200", currency: "THB", date: "2026-11-29" });
    const label = await call(updateExpense, { user: U(priya), params: { expenseId: String(r.body._id) }, body: { description: "Seafood dinner" } });
    expect(label.statusCode).toBe(200);
    const stored = await Expense.findById(r.body._id).lean();
    expect(stored.amount).toBe(3048);
    expect(stored.fx.groupAmountMinor).toBe("304800");
  });

  test("2. weekend: requested and effective dates are both kept; older than 7 days needs confirmation", async () => {
    const g = await trip();
    published.set("THB|INR|2026-11-29", { rate: "2.741", date: "2026-11-27" });
    const q = await quote(g, { amount: "100", currency: "THB", date: "2026-11-29" });
    expect(q.body).toMatchObject({ requestedDate: "2026-11-29", effectiveDate: "2026-11-27", rateAgeDays: 2, needsConfirmation: false });
    const r = await post(g, { fx: { quoteId: q.body.quoteId, amount: "100", currency: "THB", date: "2026-11-29" } });
    expect(r.body.fx).toMatchObject({ requestedDate: "2026-11-29", effectiveDate: "2026-11-27" });

    published.set("NPR|INR|2026-11-20", { rate: "0.625", date: "2026-11-10" });
    const old = await quote(g, { amount: "1000", currency: "NPR", date: "2026-11-20" });
    expect(old.body).toMatchObject({ rateAgeDays: 10, needsConfirmation: true });
    const refused = await post(g, { fx: { quoteId: old.body.quoteId, amount: "1000", currency: "NPR", date: "2026-11-20" } });
    expect(refused.statusCode).toBe(409);
    expect(refused.body.code).toBe("STALE_RATE_CONFIRM");
    const ok = await post(g, { fx: { quoteId: old.body.quoteId, amount: "1000", currency: "NPR", date: "2026-11-20", confirmStaleRate: true } });
    expect(ok.statusCode).toBe(201);
    expect(ok.body.amount).toBe(625);
  });

  test("future dates are refused in the trip's time zone", async () => {
    const g = await trip({ tripTimezone: "Pacific/Kiritimati" }); // UTC+14
    const tomorrow = new Date(Date.parse(`${todayIn("Pacific/Kiritimati")}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
    const q = await quote(g, { amount: "10", currency: "USD", date: tomorrow });
    expect(q.statusCode).toBe(400);
    expect(q.body.code).toBe("FX_FUTURE_DATE");
  });

  test("3. 0- and 3-decimal currencies and uneven splits", async () => {
    const g = await trip({}, [a, b]); // three people
    published.set("JPY|INR|2026-11-25", { rate: "0.5814" });
    const jq = await quote(g, { amount: "1000", currency: "JPY", date: "2026-11-25" });
    expect(jq.body).toMatchObject({ originalAmount: "1000", groupAmount: "581.40" });
    expect((await quote(g, { amount: "100.5", currency: "JPY", date: "2026-11-25" })).body.code).toBe("FX_BAD_AMOUNT");

    published.set("KWD|INR|2026-11-25", { rate: "300.123" });
    const kq = await quote(g, { amount: "1.234", currency: "KWD", date: "2026-11-25" });
    expect(kq.body).toMatchObject({ originalAmount: "1.234", originalMinorUnit: 3, groupAmount: "370.35" }); // 370.351782

    // INR 100 / 3 = 33.34 + 33.33 + 33.33 (via a 1:1 manual rate on USD 100)
    const r = await post(g, { fx: { amount: "100", currency: "USD", date: "2026-11-25", override: { type: "manual_rate", rate: "1" } } });
    expect(r.statusCode).toBe(201);
    expect(Object.values(sharesOf(r.body)).sort()).toEqual([33.33, 33.33, 33.34]);

    // KWD can be paid in but not settled in.
    const bad = await call(createGroup, { user: U(priya), body: { name: `K${++n}`, settings: { currency: "KWD" } } });
    expect(bad.statusCode).toBe(400);
  });

  test("4. exact splits in the paid currency convert once and sum exactly", async () => {
    const g = await trip();
    const ids = [priya, a, b, c].map((u) => String(u._id));
    const r = await post(g, {
      splitType: "exact", participants: ids,
      exactSplits: [{ userId: ids[0], share: "100" }, { userId: ids[1], share: "200.50" }, { userId: ids[2], share: "333.33" }, { userId: ids[3], share: "566.17" }],
      fx: { amount: "1200", currency: "THB", date: "2026-11-29", override: { type: "actual_debit", groupAmount: "3048.01" } },
    });
    expect(r.statusCode).toBe(201);
    const total = r.body.splits.reduce((s, x) => s + Math.round(x.share * 100), 0);
    expect(total).toBe(304801);

    const wrong = await post(g, {
      splitType: "exact", participants: ids,
      exactSplits: ids.map((id) => ({ userId: id, share: "300" })).map((x, i) => (i === 0 ? { ...x, share: "299.99" } : x)),
      fx: { amount: "1200", currency: "THB", date: "2026-11-29", override: { type: "manual_rate", rate: "2.5" } },
    });
    expect(wrong.statusCode).toBe(400);
    expect(wrong.body.message).toMatch(/THB 1,200.00/);
  });

  test("itemized bill in the paid currency", async () => {
    const g = await trip({}, [a, b]);
    const [p, x, y] = [priya, a, b].map((u) => String(u._id));
    const r = await post(g, {
      splitType: "itemized",
      items: [{ name: "Pad thai", amount: "200", userIds: [p] }, { name: "Beer", amount: "300", userIds: [x, y] }, { name: "Rice", amount: "100", userIds: [p, x, y] }],
      fx: { amount: "600", currency: "THB", date: "2026-11-29", override: { type: "manual_rate", rate: "2.5" } },
    });
    expect(r.statusCode).toBe(201);
    expect(r.body.amount).toBe(1500);
    // Priya 200+33.33 THB, Arjun/Bela 150+33.33 THB, at 2.5
    expect(sharesOf(r.body)).toEqual({ [p]: 583.34, [x]: 458.33, [y]: 458.33 });
  });

  test("5. provider failure or unsupported pair never posts", async () => {
    const g = await trip();
    published.set("USD|INR|2026-11-29", Object.assign(new Error("down"), { status: 503, code: "FX_PROVIDER_DOWN" }));
    const q = await quote(g, { amount: "50", currency: "USD", date: "2026-11-29" });
    expect(q.statusCode).toBe(503);
    expect(q.body.code).toBe("FX_PROVIDER_DOWN");
    // No quote -> no hidden pricing at save time.
    const r = await post(g, { fx: { amount: "50", currency: "USD", date: "2026-11-29" } });
    expect(r.statusCode).toBe(409);
    expect(r.body.code).toBe("QUOTE_REQUIRED");
    expect((await quote(g, { amount: "50", currency: "XYZ" })).body.code).toBe("FX_UNSUPPORTED");
    expect(await Expense.countDocuments({ groupId: g._id })).toBe(0);
  });

  test("quotes are bound to the bill, the user and the group, and expire", async () => {
    const g = await trip();
    const other = await trip();
    published.set("USD|INR|2026-11-29", { rate: "92.61" });
    const q = await quote(g, { amount: "50", currency: "USD", date: "2026-11-29" });
    const fx = { quoteId: q.body.quoteId, amount: "50", currency: "USD", date: "2026-11-29" };
    expect((await post(g, { fx: { ...fx, amount: "51" } })).body.code).toBe("QUOTE_MISMATCH");
    expect((await post(g, { fx: { ...fx, date: "2026-11-28" } })).body.code).toBe("QUOTE_MISMATCH");
    expect((await post(g, { fx }, a)).body.code).toBe("QUOTE_REQUIRED");
    expect((await post(other, { fx })).body.code).toBe("QUOTE_REQUIRED");
    await FxQuote.updateOne({ _id: q.body.quoteId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await post(g, { fx })).body.code).toBe("QUOTE_EXPIRED");
    expect(await Expense.countDocuments({ groupId: g._id })).toBe(0);
  });

  test("6. simultaneous retries with one clientId post once", async () => {
    const g = await trip();
    const ids = [priya, a, b, c].map((u) => String(u._id));
    const body = {
      clientId: `fx-retry-${++n}-abcdef`, spentAt: new Date().toISOString(), groupCurrency: "INR",
      splitType: "equal", participants: ids,
      fx: { amount: "1200", currency: "THB", date: "2026-11-29", override: { type: "manual_rate", rate: "2.5" } },
    };
    const results = await Promise.all([post(g, body), post(g, body), post(g, body)]);
    expect(results.every((r) => [200, 201].includes(r.statusCode))).toBe(true);
    expect(new Set(results.map((r) => String(r.body._id))).size).toBe(1);
    expect(await Expense.countDocuments({ groupId: g._id })).toBe(1);
  });

  test("old clients' fxRate contract still works and is recorded", async () => {
    const g = await trip();
    const r = await post(g, { amount: 4175, currency: "USD", originalAmount: 50, fxRate: 83.5 });
    expect(r.statusCode).toBe(201);
    expect(r.body.fx).toMatchObject({ source: "legacy_client", originalAmountMinor: "5000", groupAmountMinor: "417500", rate: "83.5" });
    expect((await post(g, { amount: 10, currency: "USD", originalAmount: 1, fxRate: 2, fx: { amount: "1" } })).statusCode).toBe(400);
  });

  test("settlement currency locks after the first expense; default currency and time zone stay editable", async () => {
    const g = await trip();
    await post(g, { amount: 100 });
    const lock = await call(updateGroupSettings, { user: U(priya), params: { groupId: String(g._id) }, body: { settings: { currency: "THB" } } });
    expect(lock.statusCode).toBe(409);
    const ok = await call(updateGroupSettings, {
      user: U(priya), params: { groupId: String(g._id) },
      body: { settings: { defaultExpenseCurrency: "VND", tripTimezone: "Asia/Ho_Chi_Minh" } },
    });
    expect(ok.statusCode).toBe(200);
    const stored = await Group.findById(g._id).lean();
    expect(stored.settings).toMatchObject({ defaultExpenseCurrency: "VND", tripTimezone: "Asia/Ho_Chi_Minh" });
    const bad = await call(updateGroupSettings, { user: U(priya), params: { groupId: String(g._id) }, body: { settings: { tripTimezone: "Mars/Olympus" } } });
    expect(bad.statusCode).toBe(400);
  });

  test("9. an external settlement in the group currency zeroes balances (10 members)", async () => {
    const more = await Promise.all(Array.from({ length: 6 }, (_, i) => mkUser(`M${i}`)));
    const g = await trip({}, [a, b, c, ...more]);
    const r = await post(g, { fx: { amount: "999.99", currency: "THB", date: "2026-11-29", override: { type: "manual_rate", rate: "2.7306" } } });
    expect(r.statusCode).toBe(201);
    expect(r.body.splits).toHaveLength(10);
    expect(r.body.splits.reduce((s, x) => s + Math.round(x.share * 100), 0)).toBe(Math.round(r.body.amount * 100));

    let bal = await balances(g);
    const debtors = Object.entries(bal).filter(([id, v]) => id !== String(priya._id) && v < 0);
    for (const [id, v] of debtors) {
      // Priya says the debtor paid her: recorded at once (payee confirms).
      const s = await call(requestSettlement, {
        user: U(priya),
        body: { groupId: String(g._id), fromUserId: id, toUserId: String(priya._id), amount: Math.abs(v), method: "cash" },
      });
      expect({ status: s.statusCode, body: s.statusCode >= 400 ? s.body : "ok" }).toMatchObject({ status: expect.any(Number), body: "ok" });
    }
    bal = await balances(g);
    const sumAbs = Object.values(bal).reduce((s, v) => s + Math.abs(Math.round(v * 100)), 0);
    expect(sumAbs).toBe(0);
  });
});
