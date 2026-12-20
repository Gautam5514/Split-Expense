import Expense from "../models/expenseModel.js";
import Group from "../models/groupModel.js";
import User from "../models/userModel.js";
import { buildYearReview, isSettlementRow, rewindWindow, safeTimeZone } from "../utils/yearReview.js";

const DAY = 86_400_000;

/**
 * GET /api/users/me/year-review?year=2026&tz=Asia/Kolkata
 * The signed-in person's year for "SplitEase Rewind" (web and app).
 */
export const getYearReview = async (req, res) => {
  try {
    const now = new Date();
    const tz = safeTimeZone(req.query.tz);
    const window = rewindWindow(now, tz);
    const asked = req.query.year;
    const year = asked === undefined ? window.year : Number(asked);
    if (!Number.isInteger(year) || year < 2020 || year > window.currentYear)
      return res.status(400).json({ message: "That year isn't available." });

    const me = req.user.id;
    const [user, expenses] = await Promise.all([
      User.findById(me).select("name blockedUsers").lean(),
      Expense.find({
        $or: [{ paidBy: me }, { participants: me }],
        // A day either side: the exact cut happens in the person's time zone.
        date: { $gte: new Date(Date.UTC(year, 0, 1) - DAY), $lt: new Date(Date.UTC(year + 1, 0, 1) + DAY) },
      }).select("groupId description amount paidBy participants splits category date isSettlement").lean(),
    ]);
    if (!user) return res.status(404).json({ message: "User not found" });

    const payeeIds = expenses
      .filter((e) => isSettlementRow(e) && String(e.paidBy) === String(me))
      .map((e) => e.splits?.[0]?.userId || e.participants?.[0])
      .filter(Boolean);
    const [groups, people] = await Promise.all([
      Group.find({ _id: { $in: [...new Set(expenses.map((e) => String(e.groupId)))] } })
        .select("name groupType settings.currency trip").lean(),
      User.find({ _id: { $in: [...new Set(payeeIds.map(String))] } }).select("name").lean(),
    ]);
    // Someone they blocked should not turn up as "payee of the year".
    const blocked = new Set((user.blockedUsers || []).map(String));
    const names = new Map(people.filter((p) => p.name && !blocked.has(String(p._id))).map((p) => [String(p._id), p.name]));

    res.set("Cache-Control", "private, no-store");
    res.json(buildYearReview({ userId: me, name: user.name, year, now, tz, expenses, groups, names }));
  } catch (err) {
    console.error("getYearReview error:", err.message);
    res.status(500).json({ message: "Couldn't put your year together. Please try again." });
  }
};
