import mongoose from "mongoose";
import Expense from "../models/expenseModel.js";
import { createExpenseRecord } from "../services/expenseLedger.js";
import Group from "../models/groupModel.js";
import SettlementRequest from "../models/settlementRequestModel.js";
import UserProfile from "../models/userProfileModel.js";
import { createNotification } from "../controllers/notificationController.js";
import { invalidateBalanceCache, computeGroupBalances, to2 } from "../controllers/balanceController.js";
import { runOcr } from "../utils/ocrService.js";
import { isValidObjectId } from "../middleware/validate.js";
import { incrementExpenseCount } from "../utils/referralService.js";
import { io } from "../index.js";
import { notifyGroupChange } from "../utils/realtime.js";
import { isTrustedCloudinaryUrl } from "../utils/uploadSecurity.js";
import { defaultSplitFor } from "../utils/defaultSplit.js";
import {
  isValidClientId,
  offlineConflict,
  resolveSpentAt,
  isPermanentError,
  isDuplicateClientId,
} from "../utils/offlineExpense.js";
import { queueGroupStatement } from "../services/statementOutbox.js";
import {
  resolveExpenseFx, buildFxSplits, legacyFxDoc, reallocateSplits, resplitAmount,
  groupCurrencyOf, tripTimezoneOf, minorToNumber,
} from "../services/fxService.js";
import { todayIn } from "../utils/fxDates.js";
import { convertMinor, minorToString, toMinor } from "../utils/money.js";

import { EXPENSE_CATEGORIES, SPLIT_TYPES, SUPPORTED_CURRENCIES } from "../utils/groupPresets.js";

const VALID_CATEGORIES = EXPENSE_CATEGORIES;

const asId = (u) => (typeof u === "string" ? u : u?.id || u?._id?.toString());
const sameId = (a, b) => String(a) === String(b);
const ensureMember = (group, userId) =>
  (group.members || []).some((m) => sameId(m, userId));

export { buildSplits } from "../utils/expenseSplits.js";
import { buildSplits } from "../utils/expenseSplits.js";

const populateAdded = (id) =>
  Expense.findById(id)
    .populate("paidBy", "name email")
    .populate("payers.userId", "name email")
    .populate("splits.userId", "name email")
    .lean();

// The expense this phone already managed to save under this ID, if any.
const findByClientId = async (userId, clientId) => {
  const found = await Expense.findOne({ paidBy: userId, clientId }).select("_id").lean();
  return found ? populateAdded(found._id) : null;
};

// The `date` an expense is filed under. Offline sends keep the phone's time;
// a bill dated in the trip's calendar (fx block) is filed at midday UTC of
// that day, unless it is today, which keeps the real time.
const expenseDateFor = ({ clientId, spentAt, group, localDate }) => {
  if (localDate && localDate !== todayIn(tripTimezoneOf(group))) return new Date(`${localDate}T12:00:00Z`);
  return clientId !== null ? resolveSpentAt(spentAt, group.createdAt) : new Date();
};

export const addExpense = async (req, res) => {
  // Present only on offline-first requests; see utils/offlineExpense.js.
  const clientId = req.body?.clientId ?? null;
  try {
    const {
      groupId,
      description,
      amount,
      splitType: requestedSplitType,
      category = "general",
      participants = [],
      exactSplits = [],
      percentSplits = [],
      sharesSplits = [],
      items = [],
      payers = [],
      notes = "",
      currency = null,
      originalAmount = null,
      fxRate = null,
      fileUrl, // 👈 Cloudinary URL from frontend
    } = req.body;

    const uid = asId(req.user);
    if (!uid) return res.status(401).json({ message: "Unauthorized" });

    if (clientId !== null) {
      if (!isValidClientId(clientId))
        return res.status(400).json({ field: "clientId", message: "Invalid expense reference." });
      // A re-send after a lost reply gets the saved expense back - checked first,
      // so it still succeeds if the group has changed since. No second notification.
      const saved = await findByClientId(uid, clientId);
      if (saved) return res.status(200).json(saved);
    }

    // Input validation
    if (!groupId || !isValidObjectId(groupId))
      return res.status(400).json({ field: "groupId", message: "A valid group is required." });
    if (typeof description !== "string" || !description.trim())
      return res.status(400).json({ field: "description", message: "Description is required." });
    if (requestedSplitType !== undefined && !SPLIT_TYPES.includes(requestedSplitType))
      return res.status(400).json({ field: "splitType", message: "Invalid split type." });
    const splitType = requestedSplitType || "equal";

    // Everyone adds only what THEY paid - nobody can log an expense in
    // someone else's name, and one expense has one payer.
    if (req.body.paidBy !== undefined && req.body.paidBy !== null && String(req.body.paidBy) !== String(uid))
      return res.status(403).json({ field: "paidBy", message: "You can only add expenses you paid yourself." });
    if (Array.isArray(payers) && payers.length > 0)
      return res.status(400).json({ field: "payers", message: "Each person adds the part they paid as their own expense." });
    if (![participants, exactSplits, percentSplits, sharesSplits, items, payers].every((v) => v == null || Array.isArray(v)))
      return res.status(400).json({ message: "Invalid split data." });
    if (notes != null && (typeof notes !== "string" || notes.length > 500))
      return res.status(400).json({ field: "notes", message: "Notes must be under 500 characters." });
    if (description.trim().length > 200)
      return res.status(400).json({ field: "description", message: "Description must be under 200 characters." });
    // New multi-currency contract: `fx` carries the bill in the currency it was
    // paid in, and the server works out the group amount (services/fxService.js).
    const fxInput = req.body.fx ?? null;
    if (fxInput !== null && (currency || originalAmount != null || fxRate != null))
      return res.status(400).json({ field: "fx", message: "Send the currency details once." });
    let amt = Number(amount);
    if (fxInput === null) {
      if (amount === undefined || amount === null || amount === "")
        return res.status(400).json({ field: "amount", message: "Amount is required." });
      if (!Number.isFinite(amt) || amt <= 0)
        return res.status(400).json({ field: "amount", message: "Amount must be a positive number." });
      if (amt > 9999999)
        return res.status(400).json({ field: "amount", message: "Amount exceeds the maximum limit of ₹99,99,999." });
    }
    if (category && !VALID_CATEGORIES.includes(category))
      return res.status(400).json({ field: "category", message: "Invalid category. Choose from: " + VALID_CATEGORIES.join(", ") + "." });

    // Validate Group
    const group = await Group.findById(groupId);
    if (clientId !== null) {
      const splitMemberIds = splitType === "itemized"
        ? (items || []).flatMap((it) => (Array.isArray(it?.userIds) ? it.userIds : []))
        : participants || [];
      const problem = offlineConflict({
        group, userId: uid, splitMemberIds, groupCurrency: req.body.groupCurrency, fileUrl,
      });
      if (problem) return res.status(problem.status).json(problem.body);
    }
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!ensureMember(group, uid))
      return res.status(403).json({ message: "You are not a member of this group." });

    // Business groups can insist every expense carries a bill photo.
    if (group.settings?.receiptRequired && !fileUrl)
      return res.status(400).json({ field: "fileUrl", message: "This group requires a receipt photo for every expense." });

    const groupCurrency = group.settings?.currency || "INR";

    // 🔹 Multi-currency (new contract): post exactly the previewed conversion,
    // or refuse with a code the client turns into a fresh preview.
    let fxDoc = null;
    let fxGroupMinor = null;
    let fxLocalDate = null;
    if (fxInput !== null) {
      const resolved = await resolveExpenseFx({ group, userId: uid, input: fxInput });
      if (resolved.error) return res.status(resolved.error.status).json(resolved.error.body);
      fxDoc = resolved.fx;
      fxGroupMinor = resolved.groupMinor;
      fxLocalDate = fxDoc?.expenseLocalDate || resolved.sameCurrency?.expenseLocalDate || null;
      amt = minorToNumber(fxGroupMinor, groupCurrency);
    }

    // 🔹 Foreign currency (old contract): the client sends the converted
    // amount; re-derive it from the original + rate so the two can never disagree.
    let fx = null;
    if (currency && currency !== groupCurrency) {
      if (!SUPPORTED_CURRENCIES.includes(currency))
        return res.status(400).json({ field: "currency", message: "Unsupported currency." });
      const orig = Number(originalAmount);
      const rate = Number(fxRate);
      if (!Number.isFinite(orig) || orig <= 0 || !Number.isFinite(rate) || rate <= 0 || rate > 100000)
        return res.status(400).json({ field: "fxRate", message: "Enter a valid amount and exchange rate." });
      const converted = to2(orig * rate);
      if (Math.abs(converted - amt) > 0.05)
        return res.status(400).json({ field: "amount", message: "Converted amount does not match the exchange rate." });
      fx = { currency, originalAmount: to2(orig), fxRate: rate };
      fxDoc = legacyFxDoc({ currency, originalAmount: orig, fxRate: rate, amount: amt, groupCurrency });
    }

    // 🔹 OCR - uses persistent worker, no per-request init overhead
    // Only run OCR against our own Cloudinary-hosted assets - fileUrl is
    // client-supplied, and the OCR engine fetches it server-side, so an
    // unvalidated URL would let a client make the server fetch arbitrary
    // internal/external hosts (SSRF).
    let ocrText = null;
    if (fileUrl) {
      if (!isTrustedCloudinaryUrl(fileUrl)) {
        return res.status(400).json({ field: "fileUrl", message: "Invalid receipt image URL." });
      }
      ocrText = await runOcr(fileUrl);
    }

    // 🔹 Participants - deduplicate member list first to prevent split inflation
    const activeMemberIds = [...new Set(group.members.map((m) => String(m)))];
    // Itemized bills: whoever appears on an item is a participant.
    const requested = splitType === "itemized"
      ? (items || []).flatMap((it) => (Array.isArray(it?.userIds) ? it.userIds : []))
      : participants;
    let selected = requested?.length ? requested.map(String) : activeMemberIds;
    selected = [...new Set(selected.filter((p) => activeMemberIds.includes(p)))];
    const part = selected.map((id) => new mongoose.Types.ObjectId(id));

    const payerId = String(uid);
    const payerRows = [];

    // No split in the request -> the group's own split, chosen when the group
    // was created (equal / shares / percent) across all members.
    const useGroupSplit = requestedSplitType === undefined && !(participants?.length);
    let finalSplitType, splits;
    if (fxDoc && fxDoc.source !== "legacy_client") {
      // Convert once, then split the converted total exactly.
      const built = buildFxSplits({
        group, useGroupSplit, splitType,
        participantIds: useGroupSplit ? activeMemberIds : selected,
        payerId, exactSplits, percentSplits, sharesSplits, items,
        originalMinor: BigInt(fxDoc.originalAmountMinor), originalCurrency: fxDoc.originalCurrency,
        groupMinor: fxGroupMinor, groupCurrency,
      });
      if (built.error) return res.status(built.error.status).json(built.error.body);
      ({ splitType: finalSplitType, splits } = built);
    } else {
      ({ splitType: finalSplitType, splits } = useGroupSplit
        ? defaultSplitFor(group, activeMemberIds, amt, payerId)
        : {
            splitType,
            splits: buildSplits({ splitType, amount: amt, participants: part, exactSplits, percentSplits, sharesSplits, items, payerId }),
          });
    }
    const storedParticipants = useGroupSplit
      ? splits.map((sp) => new mongoose.Types.ObjectId(String(sp.userId)))
      : part;

    // Item amounts are kept as entered (the original currency for fx bills).
    const itemRows = splitType === "itemized"
      ? items.map((it) => ({
          name: String(it.name || "Item").trim().slice(0, 100) || "Item",
          amount: to2(it.amount),
          userIds: [...new Set((it.userIds || []).map(String))].map((id) => new mongoose.Types.ObjectId(id)),
        }))
      : [];

    const expense = await createExpenseRecord({
      groupId: new mongoose.Types.ObjectId(groupId),
      description: description.trim(),
      amount: amt,
      paidBy: new mongoose.Types.ObjectId(payerId),
      payers: payerRows,
      splitType: finalSplitType,
      category,
      participants: storedParticipants,
      splits,
      items: itemRows,
      notes: typeof notes === "string" ? notes.trim() : "",
      // Flat fields stay filled so older app/web builds still show the original.
      currency: fxDoc ? fxDoc.originalCurrency : fx?.currency || null,
      originalAmount: fxDoc ? Number(minorToString(fxDoc.originalAmountMinor, fxDoc.originalCurrency)) : fx?.originalAmount ?? null,
      fxRate: fxDoc ? Number(fxDoc.rate) : fx?.fxRate ?? null,
      fx: fxDoc,
      imageUrl: fileUrl || null,
      ocrText,
      // Offline expenses keep the day they happened, not the day they synced;
      // a dated foreign-currency bill keeps the day it was paid.
      date: expenseDateFor({ clientId, spentAt: req.body.spentAt, group, localDate: fxLocalDate }),
      ...(clientId !== null && { clientId }),
    }, { actorId: uid, group });

    const populated = await populateAdded(expense._id);

    invalidateBalanceCache(groupId);

    // Referral milestone: count this towards the creator's "meaningful actions".
    incrementExpenseCount(uid).catch((err) => console.error("incrementExpenseCount error:", err.message));

    // 🔹 Notify other members
    const allMembers = group.members.map((m) => String(m));
    const recipients = allMembers.filter((id) => id !== String(uid));
    if (recipients.length > 0) {
      const isSettlement = description.toLowerCase().startsWith("settlement");
      const amountText = fxDoc
        ? `${fxDoc.originalCurrency} ${minorToString(fxDoc.originalAmountMinor, fxDoc.originalCurrency)} (≈ ${groupCurrency} ${minorToString(fxDoc.groupAmountMinor, groupCurrency)})`
        : groupCurrency === "INR" ? `₹${amt}` : `${groupCurrency} ${amt}`;
      const notificationMessage = isSettlement
        ? `${description} (${amountText}) in "${group.name}"`
        : `${req.user.name} added an expense "${description}" of ${amountText} in "${group.name}"`;

      void createNotification(
        recipients,
        notificationMessage,
        `/groups/${groupId}`,
        isSettlement ? "group" : "expense",
        { groupName: group.name, groupId, amount: amt, category }
      );
    }

    // Live update: everyone viewing this group, and every member's dashboard.
    // "settlementUpdate" is kept for app builds that only know that event.
    io.to(`group:${groupId}`).emit("settlementUpdate", { groupId: String(groupId), kind: "expense" });
    void notifyGroupChange(io, groupId, "expense", allMembers);

    res.status(201).json(populated);
  } catch (err) {
    console.error("❌ addExpense:", err.message);
    if (clientId !== null) {
      // Two sends of the same expense raced; the other one saved it.
      if (isDuplicateClientId(err)) {
        const saved = await findByClientId(asId(req.user), clientId).catch(() => null);
        if (saved) return res.status(200).json(saved);
      }
      // A passing server fault must not look like a rejected expense.
      if (isDuplicateClientId(err) || !isPermanentError(err))
        return res.status(503).json({ code: "TRY_AGAIN", message: "Couldn't save right now. It will be retried." });
    }
    res.status(400).json({ message: err.message });
  }
};

// An expense as its payer may change or remove it: a real bill (never a
// settle-up record), in a group they still belong to that isn't completed.
// "Not found" for anything the caller can't see, so ids can't be probed.
const loadOwnExpense = async (req, res) => {
  const uid = asId(req.user);
  if (!uid) { res.status(401).json({ message: "Unauthorized" }); return null; }
  const { expenseId } = req.params;
  if (!isValidObjectId(expenseId)) { res.status(400).json({ message: "Invalid expense ID." }); return null; }
  const expense = await Expense.findById(expenseId);
  const group = expense ? await Group.findById(expense.groupId).select("name members isCompleted settings").lean() : null;
  if (!expense || !group || !ensureMember(group, uid)) { res.status(404).json({ message: "Expense not found." }); return null; }
  if (expense.isSettlement || String(expense.description || "").toLowerCase().startsWith("settlement")) {
    res.status(400).json({ message: "Settle-up payments can't be changed or deleted." });
    return null;
  }
  if (!sameId(expense.paidBy, uid)) { res.status(403).json({ message: "Only the person who added this expense can change or delete it." }); return null; }
  if (group.isCompleted) { res.status(400).json({ message: "This group is completed, so its expenses can't be changed." }); return null; }
  return { uid, expense, group };
};

const emitExpenseChange = (groupId, memberIds) => {
  invalidateBalanceCache(groupId);
  io.to(`group:${groupId}`).emit("settlementUpdate", { groupId: String(groupId), kind: "expense" });
  void notifyGroupChange(io, groupId, "expense", memberIds);
};

const inCurrency = (amount, currency) => (currency === "INR" ? `₹${amount}` : `${currency} ${amount}`);

// Works out a corrected amount for updateExpense: { set, revision }, or
// { error: { status, body } }. `amount` is in the group currency; a bill paid
// in another currency takes `originalAmount` and keeps the rate it was saved with.
const correctedAmount = ({ uid, expense, group, amount, originalAmount }) => {
  const bad = (field, message, status = 400, code) => ({ error: { status, body: { field, message, ...(code && { code }) } } });
  const field = originalAmount !== undefined ? "originalAmount" : "amount";
  if (amount !== undefined && originalAmount !== undefined) return bad("amount", "Send the new amount once.");
  if ((expense.payers || []).length)
    return bad(field, "This expense has several payers, so its amount can't be changed. Delete it and add it again.");
  if (expense.splitType === "itemized")
    return bad(field, "This bill is split item by item, so its amount can't be changed. Delete it and add it again.");

  const groupCurrency = groupCurrencyOf(group);
  const currentFx = expense.fx?.originalAmountMinor
    ? expense.fx.toObject?.() || expense.fx
    : expense.currency && expense.originalAmount
      ? legacyFxDoc({ currency: expense.currency, originalAmount: expense.originalAmount, fxRate: expense.fxRate, amount: expense.amount, groupCurrency, date: expense.date })
      : null;
  const foreign = currentFx && currentFx.originalCurrency !== groupCurrency ? currentFx : null;

  let newMinor, fxSet = {}, fxBefore = {}, fxAfter = {};
  if (foreign) {
    if (originalAmount === undefined)
      return bad("amount", `This was paid in ${foreign.originalCurrency}, so enter the amount in ${foreign.originalCurrency}.`);
    if (foreign.groupCurrency !== groupCurrency)
      return bad(field, "This group's currency changed since the expense was added.", 409);
    const origMinor = toMinor(originalAmount, foreign.originalCurrency);
    if (origMinor === null || origMinor <= 0n) return bad(field, `Enter a valid ${foreign.originalCurrency} amount.`);
    if (origMinor === BigInt(foreign.originalAmountMinor)) return { unchanged: true };
    newMinor = convertMinor(origMinor, foreign.rate, foreign.originalCurrency, groupCurrency);
    if (newMinor <= 0n) return bad(field, "That amount is too small.");
    fxSet = {
      fx: { ...foreign, originalAmountMinor: origMinor.toString(), groupAmountMinor: newMinor.toString() },
      // Flat copies, read by older app/web builds.
      originalAmount: minorToNumber(origMinor, foreign.originalCurrency),
    };
    fxBefore = { originalCurrency: foreign.originalCurrency, originalAmountMinor: foreign.originalAmountMinor };
    fxAfter = { originalCurrency: foreign.originalCurrency, originalAmountMinor: origMinor.toString() };
  } else {
    if (originalAmount !== undefined) return bad(field, "This expense wasn't paid in another currency.");
    newMinor = toMinor(amount, groupCurrency);
    if (newMinor === null || newMinor <= 0n) return bad(field, "Enter a valid amount.");
  }

  const newAmount = minorToNumber(newMinor, groupCurrency);
  if (newAmount > 9999999) return bad(field, "That amount is too large.");
  if (!foreign && newAmount === expense.amount) return { unchanged: true };

  // Someone who left did so settled up. Changing their share now would leave
  // money owed by a person who is no longer in the group.
  const members = new Set(group.members.map(String));
  if (expense.splits.some((sp) => Number(sp.share) > 0 && !members.has(String(sp.userId))))
    return bad(field, "Someone in this split has left the group, so the amount can't be changed.", 409, "MEMBER_LEFT");

  const splits = resplitAmount({ expense, group, newMinor, currency: groupCurrency });
  const snapshot = (rows) => rows.map((sp) => ({ userId: String(sp.userId), share: sp.share }));
  return {
    set: { amount: newAmount, splits, ...fxSet },
    revision: {
      at: new Date(),
      by: uid,
      kind: "amount_edit",
      before: { amount: expense.amount, ...fxBefore, splits: snapshot(expense.splits) },
      after: { amount: newAmount, ...fxAfter, splits: snapshot(splits) },
    },
  };
};

// PATCH /api/expenses/:expenseId - the payer fixes their own bill. Body, all optional:
//   { description, category, notes }  labels, balances stay as they are
//   { amount }                        new total, in the group currency
//   { originalAmount }                new total of a bill paid in another currency
// A new total is split between the same people by the same rule and kept as a
// revision. Settle-ups already made are untouched: balances move by the difference.
export const updateExpense = async (req, res) => {
  try {
    const found = await loadOwnExpense(req, res);
    if (!found) return;
    const { uid, expense, group } = found;
    const { description, category, notes, amount, originalAmount } = req.body || {};
    if ([description, category, notes, amount, originalAmount].every((v) => v === undefined))
      return res.status(400).json({ message: "Nothing to update." });

    const set = {};
    if (description !== undefined) {
      if (typeof description !== "string" || !description.trim())
        return res.status(400).json({ field: "description", message: "Description is required." });
      if (description.trim().length > 200)
        return res.status(400).json({ field: "description", message: "Description must be under 200 characters." });
      if (description.trim().toLowerCase().startsWith("settlement"))
        return res.status(400).json({ field: "description", message: "Pick a different description." });
      set.description = description.trim();
    }
    if (category !== undefined) {
      if (!VALID_CATEGORIES.includes(category))
        return res.status(400).json({ field: "category", message: "Invalid category. Choose from: " + VALID_CATEGORIES.join(", ") + "." });
      set.category = category;
    }
    if (notes !== undefined) {
      if (notes !== null && (typeof notes !== "string" || notes.length > 500))
        return res.status(400).json({ field: "notes", message: "Notes must be under 500 characters." });
      set.notes = typeof notes === "string" ? notes.trim() : "";
    }

    let revision = null;
    if (amount !== undefined || originalAmount !== undefined) {
      const change = correctedAmount({ uid, expense, group, amount, originalAmount });
      if (change.error) return res.status(change.error.status).json(change.error.body);
      if (!change.unchanged) {
        Object.assign(set, change.set);
        revision = change.revision;
      }
    }

    if (Object.keys(set).length) {
      // Only if nobody changed it in between (two taps, two devices).
      const result = await Expense.updateOne(
        { _id: expense._id, updatedAt: expense.updatedAt ?? null },
        { $set: { ...set, lastEditedBy: uid }, ...(revision && { $push: { revisions: revision } }) },
        { runValidators: true }
      );
      if (!result.matchedCount)
        return res.status(409).json({ code: "EXPENSE_CHANGED", message: "This expense just changed. Reload and try again." });

      const memberIds = group.members.map(String);
      emitExpenseChange(expense.groupId, memberIds);
      const recipients = memberIds.filter((id) => id !== String(uid));
      if (revision && recipients.length) {
        const groupCurrency = groupCurrencyOf(group);
        void createNotification(
          recipients,
          `${req.user.name || "A member"} changed "${set.description || expense.description}" from ${inCurrency(expense.amount, groupCurrency)} to ${inCurrency(set.amount, groupCurrency)} in "${group.name}"`,
          `/groups/${expense.groupId}`,
          "expense",
          { groupName: group.name, groupId: String(expense.groupId), amount: set.amount, category: set.category || expense.category || "general" }
        );
      }
    }
    res.json(await populateAdded(expense._id));
  } catch (err) {
    console.error("❌ updateExpense:", err.message);
    res.status(500).json({ message: "Couldn't update that expense." });
  }
};

// PATCH /api/expenses/:expenseId/fx - correct the conversion of a posted
// foreign-currency bill, e.g. to the amount the card was actually charged:
//   { override: { type: "actual_debit", groupAmount: "3048", reason? } }
//   { override: { type: "manual_rate", rate: "2.54", reason? } }
//   { quoteId, confirmStaleRate? }   (a fresh preview for the same bill)
// The original amount, currency and date stay; the new group total is spread
// over the same people in the same proportions, and the change is kept as a
// revision. Settle-ups already made are untouched - balances simply move by
// the difference.
export const repriceExpenseFx = async (req, res) => {
  try {
    const found = await loadOwnExpense(req, res);
    if (!found) return;
    const { uid, expense, group } = found;
    const fullGroup = await Group.findById(expense.groupId).lean();
    const groupCurrency = groupCurrencyOf(fullGroup);
    if ((expense.payers || []).length)
      return res.status(400).json({ message: "This expense has several payers, so its conversion can't be changed here." });

    const current = expense.fx?.originalAmountMinor
      ? expense.fx.toObject?.() || expense.fx
      : expense.currency && expense.originalAmount
        ? legacyFxDoc({ currency: expense.currency, originalAmount: expense.originalAmount, fxRate: expense.fxRate, amount: expense.amount, groupCurrency, date: expense.date })
        : null;
    if (!current || current.originalCurrency === groupCurrency)
      return res.status(400).json({ message: "This expense wasn't paid in another currency." });
    if (current.groupCurrency !== groupCurrency)
      return res.status(409).json({ message: "This group's currency changed since the expense was added." });

    const { quoteId, override, confirmStaleRate } = req.body || {};
    if (!quoteId && !override) return res.status(400).json({ message: "Send the new rate or the amount charged." });
    const resolved = await resolveExpenseFx({
      group: fullGroup,
      userId: uid,
      input: {
        quoteId, override, confirmStaleRate,
        amount: minorToString(current.originalAmountMinor, current.originalCurrency),
        currency: current.originalCurrency,
        date: current.expenseLocalDate || current.requestedDate,
      },
    });
    if (resolved.error) return res.status(resolved.error.status).json(resolved.error.body);
    const next = resolved.fx;
    next.expenseLocalDate = current.expenseLocalDate || next.expenseLocalDate;

    const newAmount = minorToNumber(resolved.groupMinor, groupCurrency);
    const splits = reallocateSplits(expense.splits, resolved.groupMinor, groupCurrency);
    const revision = {
      at: new Date(),
      by: uid,
      kind: "fx_reprice",
      reason: next.overrideReason,
      before: {
        amount: expense.amount, groupAmountMinor: current.groupAmountMinor, rate: current.rate,
        source: current.source, effectiveDate: current.effectiveDate,
        splits: expense.splits.map((sp) => ({ userId: String(sp.userId), share: sp.share })),
      },
      after: {
        amount: newAmount, groupAmountMinor: next.groupAmountMinor, rate: next.rate,
        source: next.source, effectiveDate: next.effectiveDate,
        splits: splits.map((sp) => ({ userId: String(sp.userId), share: sp.share })),
      },
    };

    // Only if nobody changed it in between (two taps, two devices).
    const result = await Expense.updateOne(
      { _id: expense._id, updatedAt: expense.updatedAt },
      {
        $set: { amount: newAmount, splits, fx: next, fxRate: Number(next.rate), lastEditedBy: uid },
        $push: { revisions: revision },
      }
    );
    if (!result.modifiedCount)
      return res.status(409).json({ code: "EXPENSE_CHANGED", message: "This expense just changed. Reload and try again." });

    const memberIds = group.members.map(String);
    emitExpenseChange(expense.groupId, memberIds);
    const recipients = memberIds.filter((id) => id !== String(uid));
    if (recipients.length) {
      const how = next.source === "actual_debit" ? "the amount charged" : "a new rate";
      void createNotification(
        recipients,
        `${req.user.name || "A member"} updated "${expense.description}" to ${groupCurrency} ${minorToString(next.groupAmountMinor, groupCurrency)} using ${how} in "${group.name}"`,
        `/groups/${expense.groupId}`,
        "expense",
        { groupName: group.name, groupId: String(expense.groupId), amount: newAmount, category: expense.category || "general" }
      );
    }
    res.json(await populateAdded(expense._id));
  } catch (err) {
    console.error("❌ repriceExpenseFx:", err.message);
    res.status(500).json({ message: "Couldn't update that expense." });
  }
};

// DELETE /api/expenses/:expenseId - the payer removes a bill they added.
// Everyone else in the group is told, and balances update live.
export const deleteExpense = async (req, res) => {
  try {
    const found = await loadOwnExpense(req, res);
    if (!found) return;
    const { uid, expense, group } = found;
    await Expense.deleteOne({ _id: expense._id });
    const memberIds = group.members.map(String);
    emitExpenseChange(expense.groupId, memberIds);
    const recipients = memberIds.filter((id) => id !== String(uid));
    if (recipients.length) {
      void createNotification(
        recipients,
        `${req.user.name || "A member"} deleted the expense "${expense.description}" of ${inCurrency(expense.amount, groupCurrencyOf(group))} in "${group.name}"`,
        `/groups/${expense.groupId}`,
        "expense",
        { groupName: group.name, groupId: String(expense.groupId), amount: expense.amount, category: expense.category || "general" }
      );
    }
    res.json({
      success: true,
      deleted: { _id: expense._id, description: expense.description, amount: expense.amount, groupId: expense.groupId },
    });
  } catch (err) {
    console.error("❌ deleteExpense:", err.message);
    res.status(500).json({ message: "Couldn't delete that expense." });
  }
};

export const getExpenses = async (req, res) => {
  try {
    const { groupId } = req.params;
    const uid = asId(req.user);
    if (!uid) return res.status(401).json({ message: "Unauthorized" });

    if (!groupId || !isValidObjectId(groupId)) {
      return res.status(400).json({ message: "Invalid group ID." });
    }

    const group = await Group.findById(groupId).select("members").lean();
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!ensureMember(group, uid)) {
      return res.status(403).json({ message: "You are not a member of this group." });
    }

    // Opt-in pagination: only when the client sends ?limit=. Without it the
    // response is the same full array older web/app builds already expect.
    const wantsPage = req.query.limit !== undefined;
    if (!wantsPage) {
      const expenses = await Expense.find({ groupId })
        .sort({ date: -1 })
        .populate("paidBy", "name email")
        .populate("payers.userId", "name email")
        .populate("splits.userId", "name email")
        .lean();
      return res.json(expenses);
    }

    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const filter = { groupId };
    if (req.query.cursor) {
      // cursor = "<dateMs>_<expenseId>" of the last item of the previous page
      const [ms, id] = String(req.query.cursor).split("_");
      const cursorDate = new Date(Number(ms));
      if (Number.isNaN(cursorDate.getTime()) || !isValidObjectId(id)) {
        return res.status(400).json({ message: "Invalid cursor." });
      }
      filter.$or = [
        { date: { $lt: cursorDate } },
        { date: cursorDate, _id: { $lt: id } },
      ];
    }
    const rows = await Expense.find(filter)
      .sort({ date: -1, _id: -1 })
      .limit(limit + 1)
      .populate("paidBy", "name email")
      .populate("payers.userId", "name email")
      .populate("splits.userId", "name email")
      .lean();
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const last = items[items.length - 1];
    res.json({
      items,
      nextCursor: hasMore && last ? `${new Date(last.date).getTime()}_${last._id}` : null,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ── Settlement request/confirm flow ──────────────────────────────────────
//
// A settlement can never be written to Expense (and therefore can never move
// a balance) from a single party's say-so. Whoever clicks first only creates
// a `pending` SettlementRequest; the OTHER party must explicitly confirm it
// before createSettlementExpense() below ever runs. This closes the old
// /expenses/settle bug where any member could silently zero out anyone
// else's debt with no counterparty approval.
//
// Math: paidBy=from (+amount to from's balance), splits=[{to, amount}] (-amount from to's balance)
// Net effect: both balances move toward 0. Future expenses accumulate from the new 0 baseline.
const createSettlementExpense = async ({ groupId, fromUserId, toUserId, amount, method }) => {
  const expense = await Expense.create({
    groupId:      new mongoose.Types.ObjectId(groupId),
    description:  `Settlement (${method === "online" ? "Online" : "Cash"})`,
    amount,
    paidBy:       new mongoose.Types.ObjectId(fromUserId),
    splitType:    "exact",
    category:     "general",
    participants: [new mongoose.Types.ObjectId(toUserId)],
    splits:       [{ userId: new mongoose.Types.ObjectId(toUserId), share: amount }],
    isSettlement: true,
    date:         new Date(),
  });
  invalidateBalanceCache(groupId);
  return expense;
};

// How much `fromUserId` can currently settle with `toUserId`, per the live
// balance sheet - never trust a client-supplied amount against a stale
// balance. Returns null if either user has no live group balance (e.g. not
// a member, or the group vanished).
export const maxSettleableBetween = (balances, fromUserId, toUserId) => {
  const fromBal = balances[String(fromUserId)];
  const toBal = balances[String(toUserId)];
  if (fromBal === undefined || toBal === undefined) return null;
  if (fromBal > -0.01) return 0; // fromUser doesn't currently owe anything
  if (toBal < 0.01) return 0;    // toUser isn't currently owed anything
  return to2(Math.min(-fromBal, toBal));
};

const populateRequest = (query) =>
  query
    .populate("fromUserId", "name email")
    .populate("toUserId", "name email")
    .populate("initiatedBy", "name email")
    .lean();

// POST /api/expenses/settle/request
// Debtor: "I paid" -> pending until the creditor confirms.
// Creditor: "I received it" -> settles immediately (see below).
export const requestSettlement = async (req, res) => {
  try {
    const uid = asId(req.user);
    const { groupId, fromUserId, toUserId, amount, method = "cash", note = "" } = req.body;

    if (!groupId || !fromUserId || !toUserId || !amount)
      return res.status(400).json({ message: "groupId, fromUserId, toUserId and amount are required." });
    if (![groupId, fromUserId, toUserId].every(isValidObjectId))
      return res.status(400).json({ message: "Invalid group or member id." });
    if (note != null && typeof note !== "string")
      return res.status(400).json({ message: "Note must be text." });
    if (sameId(fromUserId, toUserId))
      return res.status(400).json({ message: "A member cannot settle with themselves." });
    if (!["cash", "online"].includes(method))
      return res.status(400).json({ message: "Invalid payment method." });

    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0)
      return res.status(400).json({ message: "Amount must be a positive number." });
    if (amt > 9999999)
      return res.status(400).json({ message: "Amount exceeds the maximum limit of ₹99,99,999." });

    // Only the two people actually involved can start a claim about their own debt.
    if (!sameId(uid, fromUserId) && !sameId(uid, toUserId))
      return res.status(403).json({ message: "You can only settle a balance you're a party to." });

    const group = await Group.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!ensureMember(group, fromUserId) || !ensureMember(group, toUserId))
      return res.status(403).json({ message: "Both members must be part of this group." });

    // Math validation: never let a claimed settlement exceed the live outstanding balance.
    const computed = await computeGroupBalances(groupId);
    if (!computed) return res.status(404).json({ message: "Group not found." });
    const maxSettleable = maxSettleableBetween(computed.balances, fromUserId, toUserId);
    if (!maxSettleable) {
      return res.status(400).json({
        message: "There is no outstanding balance between these two members right now.",
      });
    }
    if (amt > maxSettleable + 0.01) {
      return res.status(400).json({
        message: `Amount exceeds the outstanding balance - at most ₹${maxSettleable.toFixed(2)} can be settled between these two members right now.`,
      });
    }

    // The creditor is the one who knows whether the money arrived, and
    // recording "I received it" can only shrink what they're owed - it can't
    // hurt the debtor. So no counter-confirmation: it settles immediately and
    // the debtor is just told. (A debtor's "I paid" still needs the creditor.)
    if (sameId(uid, toUserId)) {
      const expense = await createSettlementExpense({ groupId, fromUserId, toUserId, amount: amt, method });
      const done = await SettlementRequest.create({
        groupId, fromUserId, toUserId,
        amount: amt, method, note: (note || "").trim().slice(0, 200),
        initiatedBy: uid,
        status: "confirmed",
        expenseId: expense._id,
        respondedAt: new Date(),
      });
      void createNotification(
        [fromUserId],
        `${req.user.name} marked your ₹${amt.toFixed(0)} payment as received in "${group.name}".`,
        `/groups/${groupId}`,
        "settlement",
        { groupName: group.name, groupId, amount: amt, kind: "confirmed" }
      );
      io.to(`group:${groupId}`).emit("settlementUpdate", { groupId: String(groupId), kind: "confirmed" });
      void notifyGroupChange(io, groupId, "confirmed");
      // Last debt cleared? Email everyone the final statement (no-op otherwise).
      void queueGroupStatement(groupId, { reason: "settled", triggeredBy: { userId: uid, name: req.user.name }, onlyIfSettled: true });
      const populatedDone = await populateRequest(SettlementRequest.findById(done._id));
      return res.status(201).json(populatedDone);
    }

    // Idempotency: if an identical-direction request is already pending, don't
    // error out - just return the existing one (200) and re-nudge the
    // counterparty. A debtor who taps "I've Paid" twice (double tap, stale UI,
    // retry after a flaky network) should never see a scary 409; they should
    // just see "request already sent, waiting for confirmation".
    const existingPending = await SettlementRequest.findOne({
      groupId, fromUserId, toUserId, status: "pending",
    });
    if (existingPending) {
      const populatedExisting = await populateRequest(SettlementRequest.findById(existingPending._id));
      const counterpartyId = sameId(uid, fromUserId) ? toUserId : fromUserId;
      void createNotification(
        [counterpartyId],
        `${req.user.name} is still waiting for you to confirm their ₹${Number(existingPending.amount).toFixed(0)} payment in "${group.name}".`,
        `/groups/${groupId}`,
        "settlement",
        { groupName: group.name, groupId, amount: existingPending.amount, kind: "requested" }
      );
      io.to(`group:${groupId}`).emit("settlementUpdate", { groupId: String(groupId), kind: "requested" });
      void notifyGroupChange(io, groupId, "requested");
      return res.status(200).json(populatedExisting);
    }

    let request;
    try {
      request = await SettlementRequest.create({
        groupId, fromUserId, toUserId,
        amount: amt, method, note: (note || "").trim().slice(0, 200),
        initiatedBy: uid,
      });
    } catch (err) {
      // Lost a create race against a concurrent identical request - treat the
      // winner as the canonical pending one and return it, same as above.
      if (err.code === 11000) {
        const winner = await SettlementRequest.findOne({
          groupId, fromUserId, toUserId, status: "pending",
        });
        if (winner) {
          const populatedWinner = await populateRequest(SettlementRequest.findById(winner._id));
          return res.status(200).json(populatedWinner);
        }
        return res.status(409).json({ message: "A settlement request between these two members is already pending." });
      }
      throw err;
    }

    const populated = await populateRequest(SettlementRequest.findById(request._id));

    const counterpartyId = sameId(uid, fromUserId) ? toUserId : fromUserId;
    const message = `${req.user.name} says they paid you ₹${amt.toFixed(0)} in "${group.name}". Tap to confirm.`;

    void createNotification([counterpartyId], message, `/groups/${groupId}`, "settlement", {
      groupName: group.name,
      groupId,
      amount: amt,
      kind: "requested",
    });
    io.to(`group:${groupId}`).emit("settlementUpdate", { groupId, kind: "requested" });
    void notifyGroupChange(io, groupId, "requested");

    res.status(201).json(populated);
  } catch (err) {
    console.error("❌ requestSettlement:", err.message);
    res.status(500).json({ message: err.message });
  }
};

// POST /api/expenses/settle/:requestId/confirm
// Only the party who did NOT initiate the request may confirm it.
export const confirmSettlementRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    if (!isValidObjectId(requestId))
      return res.status(400).json({ message: "Invalid request id." });

    const uid = asId(req.user);
    const request = await SettlementRequest.findById(requestId);
    if (!request) return res.status(404).json({ message: "Settlement request not found." });
    if (request.status !== "pending")
      return res.status(409).json({ message: `This settlement request was already ${request.status}.` });
    if (!sameId(request.fromUserId, uid) && !sameId(request.toUserId, uid))
      return res.status(403).json({ message: "You are not a party to this settlement." });
    if (sameId(request.initiatedBy, uid))
      return res.status(403).json({ message: "You can't confirm your own settlement request - the other member needs to." });

    const group = await Group.findById(request.groupId);
    if (!group) return res.status(404).json({ message: "Group not found." });

    // Re-validate against the CURRENT balance, not the balance at request time -
    // other expenses may have changed things since this request was created.
    const computed = await computeGroupBalances(request.groupId);
    if (!computed) return res.status(404).json({ message: "Group not found." });
    const maxSettleable = maxSettleableBetween(computed.balances, request.fromUserId, request.toUserId);

    // Only a *genuinely zero* outstanding balance blocks a confirm now. If the
    // outstanding amount merely shrank since the request (another expense was
    // added, or debt got partially settled elsewhere), we clamp the settlement
    // down to what's actually still owed and let it through - this removes the
    // frustrating "reject and re-request" loop the user hit, while keeping the
    // hard invariant that we never settle MORE than is really owed.
    if (!maxSettleable || maxSettleable < 0.01) {
      return res.status(409).json({
        message: "There's no outstanding balance left between you two to settle. This request is stale - reject it.",
      });
    }
    const settleAmount = to2(Math.min(Number(request.amount), maxSettleable));
    const wasClamped = settleAmount < Number(request.amount) - 0.01;

    const expense = await createSettlementExpense({
      groupId: request.groupId,
      fromUserId: request.fromUserId,
      toUserId: request.toUserId,
      amount: settleAmount,
      method: request.method,
    });

    request.status = "confirmed";
    request.amount = settleAmount; // record the amount actually settled
    request.expenseId = expense._id;
    request.respondedAt = new Date();
    await request.save();

    void createNotification(
      [request.initiatedBy],
      wasClamped
        ? `${req.user.name} confirmed ₹${settleAmount.toFixed(0)} of your settlement in "${group.name}" (the outstanding balance had changed).`
        : `${req.user.name} confirmed the ₹${settleAmount.toFixed(0)} settlement in "${group.name}".`,
      `/groups/${request.groupId}`,
      "settlement",
      { groupName: group.name, groupId: request.groupId, amount: settleAmount, kind: "confirmed" }
    );
    io.to(`group:${request.groupId}`).emit("settlementUpdate", { groupId: String(request.groupId), kind: "confirmed" });
    void notifyGroupChange(io, request.groupId, "confirmed");
    // Last debt cleared? Email everyone the final statement (no-op otherwise).
    void queueGroupStatement(request.groupId, { reason: "settled", triggeredBy: { userId: uid, name: req.user.name }, onlyIfSettled: true });

    const populated = await populateRequest(SettlementRequest.findById(request._id));
    res.json({ request: populated, expense });
  } catch (err) {
    console.error("❌ confirmSettlementRequest:", err.message);
    res.status(500).json({ message: err.message });
  }
};

// POST /api/expenses/settle/:requestId/reject
// The counterparty disputes the claim ("I haven't received/paid this") - no
// balance change, the requester is notified so they can correct and resend.
export const rejectSettlementRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    if (!isValidObjectId(requestId))
      return res.status(400).json({ message: "Invalid request id." });

    const uid = asId(req.user);
    const request = await SettlementRequest.findById(requestId);
    if (!request) return res.status(404).json({ message: "Settlement request not found." });
    if (request.status !== "pending")
      return res.status(409).json({ message: `This settlement request was already ${request.status}.` });
    if (sameId(request.initiatedBy, uid))
      return res.status(403).json({ message: "You can't reject your own settlement request - cancel it instead." });
    if (!sameId(request.fromUserId, uid) && !sameId(request.toUserId, uid))
      return res.status(403).json({ message: "You are not a party to this settlement." });

    request.status = "rejected";
    request.respondedAt = new Date();
    await request.save();

    const group = await Group.findById(request.groupId).select("name").lean();
    void createNotification(
      [request.initiatedBy],
      `${req.user.name} said this ₹${Number(request.amount).toFixed(0)} settlement wasn't confirmed in "${group?.name || "your group"}". Check the details and try again.`,
      `/groups/${request.groupId}`,
      "settlement",
      { groupName: group?.name, groupId: request.groupId, amount: request.amount, kind: "rejected" }
    );
    io.to(`group:${request.groupId}`).emit("settlementUpdate", { groupId: String(request.groupId), kind: "rejected" });
    void notifyGroupChange(io, request.groupId, "rejected");

    const populated = await populateRequest(SettlementRequest.findById(request._id));
    res.json(populated);
  } catch (err) {
    console.error("❌ rejectSettlementRequest:", err.message);
    res.status(500).json({ message: err.message });
  }
};

// POST /api/expenses/settle/:requestId/cancel
// The initiator can withdraw their own still-pending claim.
export const cancelSettlementRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    if (!isValidObjectId(requestId))
      return res.status(400).json({ message: "Invalid request id." });

    const uid = asId(req.user);
    const request = await SettlementRequest.findById(requestId);
    if (!request) return res.status(404).json({ message: "Settlement request not found." });
    if (request.status !== "pending")
      return res.status(409).json({ message: `This settlement request was already ${request.status}.` });
    if (!sameId(request.initiatedBy, uid))
      return res.status(403).json({ message: "Only the person who sent this request can cancel it." });

    request.status = "cancelled";
    request.respondedAt = new Date();
    await request.save();

    io.to(`group:${request.groupId}`).emit("settlementUpdate", { groupId: String(request.groupId), kind: "cancelled" });
    void notifyGroupChange(io, request.groupId, "cancelled");

    const populated = await populateRequest(SettlementRequest.findById(request._id));
    res.json(populated);
  } catch (err) {
    console.error("❌ cancelSettlementRequest:", err.message);
    res.status(500).json({ message: err.message });
  }
};

// GET /api/expenses/settle/pending/:groupId
export const getPendingSettlements = async (req, res) => {
  try {
    const { groupId } = req.params;
    const uid = asId(req.user);
    if (!isValidObjectId(groupId)) return res.status(400).json({ message: "Invalid group ID." });

    const group = await Group.findById(groupId).select("members").lean();
    if (!group) return res.status(404).json({ message: "Group not found." });
    if (!ensureMember(group, uid))
      return res.status(403).json({ message: "You are not a member of this group." });

    const pending = await populateRequest(
      // Only the two people involved (payer / payee) may see a pending
      // settlement - other group members must not be asked to confirm it.
      SettlementRequest.find({
        groupId,
        status: "pending",
        $or: [{ fromUserId: uid }, { toUserId: uid }],
      }).sort({ createdAt: -1 })
    );

    // Attach each creditor's UPI details so the client can render a "Pay"
    // button on a pending row even when the greedy settlement suggestions
    // (which simplify/reroute debt) don't contain a matching from->to pair.
    // Without this, a pending request can become an orphaned row the debtor
    // can see but not pay through, and the counterparty can't act on.
    const creditorIds = [...new Set(pending.map((p) => String(p.toUserId?._id || p.toUserId)))];
    const upiProfiles = creditorIds.length
      ? await UserProfile.find({ userId: { $in: creditorIds } }).select("userId upiId upiQr.url").lean()
      : [];
    const upiMap = new Map(
      upiProfiles.map((p) => [String(p.userId), { upiId: p.upiId || null, upiQrUrl: p.upiQr?.url || null }])
    );
    const enriched = pending.map((p) => ({
      ...p,
      toUpi: upiMap.get(String(p.toUserId?._id || p.toUserId)) || { upiId: null, upiQrUrl: null },
    }));

    res.json(enriched);
  } catch (err) {
    console.error("❌ getPendingSettlements:", err.message);
    res.status(500).json({ message: err.message });
  }
};
