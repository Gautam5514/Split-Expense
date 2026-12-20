// The payer corrects or removes a posted expense, against a REAL MongoDB.
// Skipped unless MONGO_TEST_URI is set (see multiCurrency.int.test.js).
import { jest } from "@jest/globals";

const URI = process.env.MONGO_TEST_URI;
const d = URI ? describe : describe.skip;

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
const { createNotification } = await import("../controllers/notificationController.js");
const { addExpense, updateExpense, deleteExpense, requestSettlement } = await import("../controllers/expenseController.js");
const { computeGroupBalances, invalidateBalanceCache } = await import("../controllers/balanceController.js");

const call = async (fn, { user, params = {}, body = {} } = {}) => {
  const res = { statusCode: 200, body: undefined, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await fn({ user, params, body, query: {} }, res);
  return res;
};
const U = (u) => ({ id: String(u._id), name: u.name });
let n = 0;
const mkUser = async (name) => (await User.create({ name, email: `${name.toLowerCase()}${++n}@edit.io`, firebaseUid: `edit${name}${n}` })).toObject();

d("editing a posted expense (real MongoDB)", () => {
  let payer, b, c;
  const mkGroup = async (settings = {}) =>
    (await Group.create({ name: `G${++n}`, createdBy: payer._id, members: [payer._id, b._id, c._id], settings: { currency: "INR", ...settings } })).toObject();
  const add = async (g, body = {}) => {
    const r = await call(addExpense, { user: U(payer), body: { groupId: String(g._id), description: "Dinner", amount: 100, category: "food", ...body } });
    expect(r.statusCode).toBe(201);
    return r.body;
  };
  const edit = (e, body, user = payer) => call(updateExpense, { user: U(user), params: { expenseId: String(e._id) }, body });
  const shares = (e) => e.splits.map((s) => s.share);
  const balances = async (g) => {
    invalidateBalanceCache(g._id);
    const all = (await computeGroupBalances(g._id)).balances;
    return [payer, b, c].map((u) => all[String(u._id)]);
  };
  const sum = (xs) => Number(xs.reduce((x, y) => x + y, 0).toFixed(2));

  beforeAll(async () => {
    await mongoose.connect(URI);
    await Promise.all([User.deleteMany({}), Group.deleteMany({}), Expense.deleteMany({})]);
    [payer, b, c] = [await mkUser("Payer"), await mkUser("Bela"), await mkUser("Chirag")];
  });
  afterAll(async () => { await mongoose.disconnect(); });
  beforeEach(() => createNotification.mockClear());

  test("a mistyped amount is fixed: shares, balances, history and notification", async () => {
    const g = await mkGroup();
    const e = await add(g, { amount: 9000 });
    createNotification.mockClear();
    const r = await edit(e, { amount: "900", description: "Lunch" });
    expect(r.statusCode).toBe(200);
    expect(r.body).toMatchObject({ amount: 900, description: "Lunch" });
    expect(shares(r.body)).toEqual([300, 300, 300]);
    expect(await balances(g)).toEqual([600, -300, -300]);
    expect(r.body.revisions).toHaveLength(1);
    expect(r.body.revisions[0]).toMatchObject({ kind: "amount_edit", before: { amount: 9000 }, after: { amount: 900 } });
    expect(createNotification).toHaveBeenCalledTimes(1);
    const [to, message] = createNotification.mock.calls[0];
    expect(to.sort()).toEqual([String(b._id), String(c._id)].sort());
    expect(message).toContain("from ₹9000 to ₹900");
  });

  test("the paisa from the old rounding is not scaled up", async () => {
    const g = await mkGroup();
    const r = await edit(await add(g, { amount: 100 }), { amount: 10000 });
    expect(shares(r.body).sort()).toEqual([3333.33, 3333.33, 3333.34]);
    expect(sum(shares(r.body))).toBe(10000);
  });

  test("group shares and percentages are applied to the new total", async () => {
    const weights = (v) => [payer, b, c].map((u, i) => ({ userId: u._id, value: v[i] }));
    const g1 = await mkGroup({ defaultSplit: { type: "shares", weights: weights([1, 2, 4]) } });
    const s = await edit(await add(g1, { amount: 1 }), { amount: 7000 });
    expect(shares(s.body)).toEqual([1000, 2000, 4000]);
    const g2 = await mkGroup({ defaultSplit: { type: "percent", weights: weights([50, 30, 20]) } });
    const p = await edit(await add(g2, { amount: 0.33 }), { amount: 1000 });
    expect(shares(p.body)).toEqual([500, 300, 200]);
  });

  test("exact splits keep their proportions, and a subset keeps its people", async () => {
    const g = await mkGroup();
    const ids = [payer, b].map((u) => String(u._id));
    const exact = await add(g, { splitType: "exact", participants: ids, exactSplits: [{ userId: ids[0], share: 25 }, { userId: ids[1], share: 75 }] });
    expect(shares((await edit(exact, { amount: 1000 })).body)).toEqual([250, 750]);
    const two = await add(g, { splitType: "equal", participants: ids });
    expect(shares((await edit(two, { amount: 501 })).body)).toEqual([250.5, 250.5]);
  });

  test("foreign bill: the original amount changes at the same rate", async () => {
    const g = await mkGroup();
    const e = await add(g, { amount: undefined, fx: { amount: "12000", currency: "THB", date: "2026-11-29", override: { type: "manual_rate", rate: "2.5" } } });
    expect(e.amount).toBe(30000);
    expect((await edit(e, { amount: 3000 })).statusCode).toBe(400);
    const r = await edit(e, { originalAmount: "1200" });
    expect(r.statusCode).toBe(200);
    expect(r.body).toMatchObject({ amount: 3000, originalAmount: 1200, currency: "THB", fxRate: 2.5 });
    expect(r.body.fx).toMatchObject({ originalAmountMinor: "120000", groupAmountMinor: "300000", rate: "2.5", source: "manual_rate" });
    expect(shares(r.body)).toEqual([1000, 1000, 1000]);
  });

  test("after a settle-up, only the difference moves", async () => {
    const g = await mkGroup();
    const e = await add(g, { amount: 900 });
    const s = await call(requestSettlement, { user: U(payer), body: { groupId: String(g._id), fromUserId: String(b._id), toUserId: String(payer._id), amount: 300, method: "cash" } });
    expect(s.statusCode).toBeLessThan(300);
    expect(await balances(g)).toEqual([300, 0, -300]);
    expect((await edit(e, { amount: 600 })).statusCode).toBe(200);
    expect(await balances(g)).toEqual([100, 100, -200]);
    const settlement = await Expense.findOne({ groupId: g._id, isSettlement: true }).lean();
    expect(settlement.amount).toBe(300);
    expect((await edit(settlement, { amount: 1 }, b)).statusCode).toBe(400);
  });

  test("refusals leave the expense as it was", async () => {
    const g = await mkGroup();
    const e = await add(g, { amount: 300 });
    expect((await edit(e, { amount: 1 }, b)).statusCode).toBe(403);
    for (const amount of [0, -5, "abc", "", null, "1.234", 99999999, {}]) expect((await edit(e, { amount })).statusCode).toBe(400);
    expect((await edit(e, { originalAmount: 5 })).statusCode).toBe(400);
    expect((await edit(e, {})).statusCode).toBe(400);
    // One bad field: nothing is saved.
    expect((await edit(e, { description: "New", amount: -1 })).statusCode).toBe(400);

    await Group.updateOne({ _id: g._id }, { $pull: { members: c._id } });
    const left = await edit(e, { amount: 600 });
    expect(left.statusCode).toBe(409);
    expect(left.body.code).toBe("MEMBER_LEFT");

    await Group.updateOne({ _id: g._id }, { $set: { isCompleted: true } });
    expect((await edit(e, { amount: 600 })).statusCode).toBe(400);
    expect(await Expense.findById(e._id).lean()).toMatchObject({ amount: 300, description: "Dinner" });
  });

  test("itemized bills can be relabelled but not re-priced", async () => {
    const g = await mkGroup();
    const ids = [payer, b].map((u) => String(u._id));
    const e = await add(g, { splitType: "itemized", items: [{ name: "Pizza", amount: 60, userIds: ids }, { name: "Coke", amount: 40, userIds: [ids[0]] }] });
    expect((await edit(e, { amount: 200 })).statusCode).toBe(400);
    expect((await edit(e, { description: "Pizza night" })).body).toMatchObject({ description: "Pizza night", amount: 100 });
  });

  test("labels or the same amount: no history, no notification", async () => {
    const g = await mkGroup();
    const e = await add(g, { amount: 300 });
    createNotification.mockClear();
    const r = await edit(e, { amount: "300.00", category: "travel", notes: " cab " });
    expect(r.body).toMatchObject({ amount: 300, category: "travel", notes: "cab" });
    expect(r.body.revisions || []).toHaveLength(0);
    expect(createNotification).not.toHaveBeenCalled();
  });

  test("two edits at once: balances always match one whole edit", async () => {
    const g = await mkGroup();
    const e = await add(g, { amount: 300 });
    const rs = await Promise.all([edit(e, { amount: 600 }), edit(e, { amount: 900 })]);
    expect(rs.some((r) => r.statusCode === 200)).toBe(true);
    expect(rs.every((r) => [200, 409].includes(r.statusCode))).toBe(true);
    const stored = await Expense.findById(e._id).lean();
    expect(sum(shares(stored))).toBe(stored.amount);
    expect(stored.revisions).toHaveLength(rs.filter((r) => r.statusCode === 200).length);
  });

  test("only the payer deletes, and balances go back", async () => {
    const g = await mkGroup();
    const e = await add(g, { amount: 300 });
    const del = (user) => call(deleteExpense, { user: U(user), params: { expenseId: String(e._id) } });
    expect((await del(b)).statusCode).toBe(403);
    expect((await del(payer)).statusCode).toBe(200);
    expect(await balances(g)).toEqual([0, 0, 0]);
  });
});
