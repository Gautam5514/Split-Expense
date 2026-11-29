// Expenses saved on a phone first and synced later, against a REAL MongoDB.
// Skipped unless MONGO_TEST_URI is set:
//   mongod --dbpath /tmp/db --port 27099 &
//   MONGO_TEST_URI=mongodb://127.0.0.1:27099/splitease_test npm run test:int
import { jest } from "@jest/globals";

const URI = process.env.MONGO_TEST_URI;
const d = URI ? describe : describe.skip;

const createNotification = jest.fn(async () => {});
const runOcr = jest.fn(async () => null);

jest.unstable_mockModule("../index.js", () => ({
  io: { to: () => ({ emit: jest.fn() }), emit: jest.fn() },
  onlineUsers: new Map(),
}));
jest.unstable_mockModule("../config/firebaseAdmin.js", () => ({ default: { auth: () => ({}), messaging: () => ({}) } }));
jest.unstable_mockModule("../utils/ocrService.js", () => ({ runOcr }));
jest.unstable_mockModule("../utils/referralService.js", () => ({ incrementExpenseCount: jest.fn(async () => {}) }));
jest.unstable_mockModule("../utils/emailService.js", () => ({ sendEmail: jest.fn(async () => {}), sendEmailsSafely: jest.fn(async () => {}) }));
jest.unstable_mockModule("../controllers/notificationController.js", () => ({ createNotification, sendPushToUsers: jest.fn(async () => {}) }));

const mongoose = (await import("mongoose")).default;
const User = (await import("../models/userModel.js")).default;
const Group = (await import("../models/groupModel.js")).default;
const Expense = (await import("../models/expenseModel.js")).default;
const { createGroup } = await import("../controllers/groupController.js");
const { addExpense } = await import("../controllers/expenseController.js");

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
const mkUser = async (name) => (await User.create({ name, email: `${name.toLowerCase()}${++n}@test.io`, firebaseUid: `${name}${n}` })).toObject();
const nextId = () => `phone-expense-${++n}`;

d("offline expense sync (real MongoDB)", () => {
  let me, a, b, c, late;

  // A group of four (me, a, b, c) plus the payload a phone would have frozen.
  const newGroup = async () => {
    const r = await call(createGroup, { user: U(me), body: { name: `G${++n}` } });
    await Group.updateOne({ _id: r.body._id }, { $push: { members: { $each: [a._id, b._id, c._id] } } });
    return Group.findById(r.body._id).lean();
  };
  const frozen = (g, extra = {}) => ({
    groupId: String(g._id), description: "Dinner", amount: 900, category: "general", notes: "",
    clientId: nextId(), spentAt: new Date().toISOString(), groupCurrency: "INR",
    splitType: "equal", participants: g.members.map(String), ...extra,
  });
  const send = (body, user = me) => call(addExpense, { user: U(user), body: { ...body } });
  const count = () => Expense.countDocuments();
  const owes = (expense) => Object.fromEntries(expense.splits.map((s) => [String(s.userId._id || s.userId), s.share]));

  beforeAll(async () => { await mongoose.connect(URI); await Expense.init(); });
  afterAll(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), Group.deleteMany({}), Expense.deleteMany({})]);
    [me, a, b, c, late] = await Promise.all(["Meera", "Asha", "Bilal", "Chen", "Lata"].map(mkUser));
    createNotification.mockClear();
    runOcr.mockReset().mockResolvedValue(null);
  });

  test("a member who joins before sync is NOT added: the four seen on the phone share it", async () => {
    const g = await newGroup();
    const body = frozen(g);
    await Group.updateOne({ _id: g._id }, { $push: { members: late._id } });
    const r = await send(body);
    expect(r.statusCode).toBe(201);
    expect(owes(r.body)).toEqual({ [me._id]: 225, [a._id]: 225, [b._id]: 225, [c._id]: 225 });
  });

  test("sending the same expense again returns the saved one: one record, one notification", async () => {
    const g = await newGroup();
    const body = frozen(g);
    const first = await send(body);
    const again = await send(body);
    expect(first.statusCode).toBe(201);
    expect(again.statusCode).toBe(200);
    expect(String(again.body._id)).toBe(String(first.body._id));
    expect(await count()).toBe(1);
    expect(createNotification).toHaveBeenCalledTimes(1);
  });

  test("simultaneous sends of one expense still record it once", async () => {
    const g = await newGroup();
    const body = frozen(g, { fileUrl: undefined });
    const results = await Promise.all(Array.from({ length: 6 }, () => send(body)));
    expect(await count()).toBe(1);
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 200, 200, 200, 200, 201]);
    expect(new Set(results.map((r) => String(r.body._id))).size).toBe(1);
    expect(createNotification).toHaveBeenCalledTimes(1);
  });

  test("a re-send still succeeds after the group was completed and a member left", async () => {
    const g = await newGroup();
    const body = frozen(g);
    await send(body);
    await Group.updateOne({ _id: g._id }, { $set: { isCompleted: true }, $pull: { members: c._id } });
    expect((await send(body)).statusCode).toBe(200);
    expect(await count()).toBe(1);
  });

  test("the same reference from two different payers is two expenses", async () => {
    const g = await newGroup();
    const body = frozen(g);
    expect((await send(body, me)).statusCode).toBe(201);
    expect((await send(body, a)).statusCode).toBe(201);
    expect(await count()).toBe(2);
  });

  test("someone in the split left before sync: refused by name of the id, nothing re-split", async () => {
    const g = await newGroup();
    const body = frozen(g);
    await Group.updateOne({ _id: g._id }, { $pull: { members: c._id } });
    const r = await send(body);
    expect(r.statusCode).toBe(409);
    expect(r.body.code).toBe("MEMBER_LEFT");
    expect(r.body.missingUserIds).toEqual([String(c._id)]);
    expect(await count()).toBe(0);
  });

  test.each([
    ["GROUP_COMPLETED", 409, (g) => Group.updateOne({ _id: g._id }, { $set: { isCompleted: true } })],
    ["GROUP_NOT_FOUND", 404, (g) => Group.deleteOne({ _id: g._id })],
    ["NOT_MEMBER", 403, (g) => Group.updateOne({ _id: g._id }, { $pull: { members: me._id } })],
    ["CURRENCY_CHANGED", 409, (g) => Group.updateOne({ _id: g._id }, { $set: { "settings.currency": "USD" } })],
    ["RECEIPT_REQUIRED", 409, (g) => Group.updateOne({ _id: g._id }, { $set: { "settings.receiptRequired": true } })],
  ])("%s is refused with its code and records nothing", async (code, status, change) => {
    const g = await newGroup();
    const body = frozen(g);
    await change(g);
    const r = await send(body);
    expect(r.statusCode).toBe(status);
    expect(r.body.code).toBe(code);
    expect(await count()).toBe(0);
  });

  test("an offline request must say who shares it", async () => {
    const g = await newGroup();
    const r = await send(frozen(g, { participants: [] }));
    expect(r.body.code).toBe("PARTICIPANTS_REQUIRED");
    expect(await count()).toBe(0);
  });

  test("shares and percentages frozen on the phone are what get recorded", async () => {
    const g = await newGroup();
    const ids = g.members.map(String);
    const shares = await send(frozen(g, {
      amount: 1000, splitType: "shares", sharesSplits: ids.map((userId, i) => ({ userId, shares: i === 0 ? 2 : 1 })),
    }));
    expect(owes(shares.body)).toEqual({ [ids[0]]: 400, [ids[1]]: 200, [ids[2]]: 200, [ids[3]]: 200 });
    const percent = await send(frozen(g, {
      amount: 200, splitType: "percent", percentSplits: ids.map((userId, i) => ({ userId, percent: [40, 30, 20, 10][i] })),
    }));
    expect(Object.values(owes(percent.body))).toEqual([80, 60, 40, 20]);
  });

  test("the expense keeps the time it happened; an impossible phone clock is ignored", async () => {
    const g = await newGroup();
    await Group.collection.updateOne({ _id: g._id }, { $set: { createdAt: new Date(Date.now() - 30 * 864e5) } });
    const monday = new Date(Date.now() - 2 * 864e5).toISOString();
    expect(new Date((await send(frozen(g, { spentAt: monday }))).body.date).toISOString()).toBe(monday);
    for (const bad of [new Date(Date.now() + 864e5).toISOString(), "1999-01-01T00:00:00.000Z", "nonsense"]) {
      const r = await send(frozen(g, { spentAt: bad }));
      expect(Math.abs(new Date(r.body.date).getTime() - Date.now())).toBeLessThan(10000);
    }
  });

  test("a database fault asks the phone to retry (503), and the retry then saves once", async () => {
    const g = await newGroup();
    const body = frozen(g);
    const boom = jest.spyOn(Expense, "create").mockRejectedValueOnce(Object.assign(new Error("connection lost"), { name: "MongoNetworkError" }));
    const r = await send(body);
    expect(r.statusCode).toBe(503);
    expect(r.body.code).toBe("TRY_AGAIN");
    boom.mockRestore();
    expect((await send(body)).statusCode).toBe(201);
    expect(await count()).toBe(1);
  });

  test("a bad reference is rejected", async () => {
    const g = await newGroup();
    for (const clientId of ["short", 12345678, { $ne: null }, "has spaces in it"]) {
      expect((await send(frozen(g, { clientId }))).statusCode).toBe(400);
    }
    expect(await count()).toBe(0);
  });

  test("OLD CLIENTS (no clientId) behave as before", async () => {
    const g = await newGroup();
    const old = { groupId: String(g._id), description: "Cab", amount: 100 };
    await Group.updateOne({ _id: g._id }, { $push: { members: late._id } });
    const r1 = await send(old);
    const r2 = await send(old);
    expect([r1.statusCode, r2.statusCode]).toEqual([201, 201]);
    expect(await count()).toBe(2); // two identical bills stay two bills
    expect(Object.keys(owes(r1.body))).toHaveLength(5); // split among everyone in the group now
    expect(r1.body.clientId).toBeUndefined();
    // Completed groups and database faults answer exactly as they did.
    await Group.updateOne({ _id: g._id }, { $set: { isCompleted: true } });
    expect((await send(old)).statusCode).toBe(201);
    const boom = jest.spyOn(Expense, "create").mockRejectedValueOnce(Object.assign(new Error("down"), { name: "MongoNetworkError" }));
    expect((await send(old)).statusCode).toBe(400);
    boom.mockRestore();
  });
});
