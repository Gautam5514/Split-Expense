// The Rewind and home-screen widget endpoints against a REAL MongoDB: the queries, the
// field lists and the route, which the unit tests don't reach. Skipped unless
// MONGO_TEST_URI is set (see offlineExpense.int.test.js for how to run).
import { jest } from "@jest/globals";

const URI = process.env.MONGO_TEST_URI;
const d = URI ? describe : describe.skip;
jest.unstable_mockModule("../config/firebaseAdmin.js", () => ({ default: { auth: () => ({}), messaging: () => ({}) } }));

const mongoose = (await import("mongoose")).default;
const User = (await import("../models/userModel.js")).default;
const Group = (await import("../models/groupModel.js")).default;
const Expense = (await import("../models/expenseModel.js")).default;
const { getYearReview } = await import("../controllers/yearReviewController.js");
const { getWidgetSummary } = await import("../controllers/balanceController.js");

const call = async (fn, user, query = {}) => {
  const res = { statusCode: 200, headers: {}, set(k, v) { this.headers[k] = v; return this; }, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  await fn({ user: { id: String(user._id) }, query }, res);
  return res;
};

d("year review and widget (real MongoDB)", () => {
  const year = new Date().getUTCFullYear() - 1;
  let me, riya, stranger, goa, flat;

  beforeAll(async () => {
    await mongoose.connect(URI);
    await Promise.all([User.deleteMany({}), Group.deleteMany({}), Expense.deleteMany({})]);
    [me, riya, stranger] = await User.create(["Meera", "Riya", "Zed"].map((name) => ({ name, email: `${name}@test.io`, firebaseUid: name })));
    const members = [me._id, riya._id];
    [goa, flat] = await Group.create([
      { name: "Goa Trip", groupType: "trip", icon: "plane", members, createdBy: me._id },
      { name: "Flat 302", members, createdBy: riya._id, settings: { currency: "USD" } },
    ]);
    const bill = (groupId, paidBy, month, day, extra = {}) => ({
      groupId, paidBy, amount: 200, description: "Dinner", category: "food", participants: members,
      splits: members.map((userId) => ({ userId, share: 100 })), date: new Date(Date.UTC(year, month, day, 12)), ...extra,
    });
    await Expense.insertMany([
      ...[3, 4, 5, 6].map((day) => bill(goa._id, me._id, 9, day)),
      bill(flat._id, riya._id, 1, 2), bill(flat._id, riya._id, 1, 3),
      bill(flat._id, riya._id, 1, 4, { date: new Date(Date.UTC(year - 1, 5, 1)) }), // another year
    ]);
  });
  afterAll(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });

  test("a person's year comes from their own bills in that year only", async () => {
    const { statusCode, body, headers } = await call(getYearReview, me, { year: String(year), tz: "Asia/Kolkata" });
    expect(statusCode).toBe(200);
    expect(headers["Cache-Control"]).toContain("no-store");
    expect(body).toMatchObject({ year, name: "Meera", bills: 6, eligible: true, groups: 2, friends: 1 });
    expect(body.topMonth).toMatchObject({ index: 9, bills: 4, group: { name: "Goa" } });
    expect(body.trips).toEqual([expect.objectContaining({ place: "Goa", month: 9 })]);
  });
  test("someone with no bills, and a bad year, get a clear answer", async () => {
    expect((await call(getYearReview, stranger, { year: String(year) })).body.eligible).toBe(false);
    expect((await call(getYearReview, me, { year: "abc" })).statusCode).toBe(400);
  });
  test("the widget lists each group with its icon, currency and my balance", async () => {
    const { body } = await call(getWidgetSummary, me);
    expect(body.groupList).toHaveLength(2);
    expect(body.groupList.find((g) => g.name === "Goa Trip")).toMatchObject({ id: String(goa._id), icon: "plane", currency: "INR", balance: 400, latest: { description: "Dinner", amount: 200 } });
    expect(body.groupList.find((g) => g.name === "Flat 302")).toMatchObject({ icon: null, currency: "USD", balance: -300 });
    expect((await call(getWidgetSummary, stranger)).body.groupList).toEqual([]);
  });
});
