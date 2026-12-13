import Group from "../models/groupModel.js";
import { isValidObjectId } from "../middleware/validate.js";
import { createQuote } from "../services/fxService.js";

const uidOf = (req) => req.user?.id || req.user?._id?.toString();

// POST /api/groups/:groupId/fx/quote
// body { amount: "1200", currency: "THB", date?: "2026-11-29",
//        override?: { type: "manual_rate", rate } | { type: "actual_debit", groupAmount }, reason? }
// -> 201 { quoteId, originalAmount, groupAmount, rate, source, requestedDate,
//          effectiveDate, needsConfirmation, display, expiresAt, ... }
export const quoteFx = async (req, res) => {
  try {
    const uid = uidOf(req);
    if (!uid) return res.status(401).json({ message: "Unauthorized" });
    const { groupId } = req.params;
    if (!isValidObjectId(groupId)) return res.status(400).json({ message: "Invalid group ID." });
    const group = await Group.findOne({ _id: groupId, members: uid }).select("members settings isCompleted").lean();
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (group.isCompleted)
      return res.status(400).json({ message: "This group is completed, so no new expenses can be added." });

    const { amount, currency, date, override } = req.body || {};
    const out = await createQuote({ group, userId: uid, amount, currency, date, override });
    if (out.error) return res.status(out.error.status).json(out.error.body);
    res.status(201).json(out.quote);
  } catch (err) {
    console.error("❌ quoteFx:", err.message);
    res.status(500).json({ message: "Couldn't price that right now." });
  }
};
