import mongoose from "mongoose";
import { SPLIT_TYPES } from "../utils/groupPresets.js";

const splitSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    share: { type: Number, required: true, min: 0 }, // the amount this user owes for this expense
  },
  { _id: false }
);

const payerSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const itemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    amount: { type: Number, required: true, min: 0 },
    userIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { _id: false }
);

const FX_SOURCES = ["same_currency", "frankfurter", "manual_rate", "actual_debit", "legacy_client"];

// The frozen conversion of a foreign-currency expense. Minor amounts and the
// rate are exact decimal strings; `amount` and `splits` above are what the
// ledger reads, and they are built from these, never the other way round.
const fxSchema = new mongoose.Schema(
  {
    originalCurrency: { type: String, required: true },
    originalMinorUnit: { type: Number, required: true },
    originalAmountMinor: { type: String, required: true },
    groupCurrency: { type: String, required: true },
    groupMinorUnit: { type: Number, required: true },
    groupAmountMinor: { type: String, required: true },
    rate: { type: String, required: true }, // 1 original = rate group
    source: { type: String, enum: FX_SOURCES, required: true },
    provider: { type: String, default: null },
    expenseLocalDate: { type: String, default: null }, // YYYY-MM-DD, trip time zone
    requestedDate: { type: String, default: null },
    effectiveDate: { type: String, default: null }, // provider's observation date
    quotedAt: { type: Date, default: null },
    quoteId: { type: mongoose.Schema.Types.ObjectId, default: null },
    overrideReason: { type: String, default: null, maxlength: 200 },
  },
  { _id: false }
);

// One entry per change that moved money on this expense (e.g. the card
// statement came in and the group agreed to use the amount charged, or the
// payer fixed a mistyped amount).
const revisionSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    by: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    kind: { type: String, enum: ["fx_reprice", "amount_edit"], required: true },
    reason: { type: String, default: null, maxlength: 200 },
    before: { type: mongoose.Schema.Types.Mixed, required: true },
    after: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: "Group", required: true, index: true },
    description: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    // Primary payer. With multiple payers this is the one who paid the most;
    // balances read `payers` whenever it is non-empty.
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    payers: { type: [payerSchema], default: [] },
    // How the expense was split
    splitType: { type: String, enum: SPLIT_TYPES, default: "equal" },
    // Itemized bills: each item is shared equally by its userIds.
    items: { type: [itemSchema], default: [] },
    // Foreign-currency expenses: `amount` is always in the group currency,
    // the original is kept for display.
    currency: { type: String, default: null },
    originalAmount: { type: Number, default: null },
    fxRate: { type: Number, default: null },
    fx: { type: fxSchema, default: null },
    revisions: { type: [revisionSchema], default: undefined },
    lastEditedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    notes: { type: String, default: "", trim: true, maxlength: 500 },
    recurringId: { type: mongoose.Schema.Types.ObjectId, ref: "RecurringExpense", default: null },
    // Optional category/type (e.g., food, travel, stay…)
    category: { type: String, default: "general", trim: true },
    // Optional subset of participants (if not all members)
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    splits: { type: [splitSchema], default: [] }, // computed or provided
    date: { type: Date, default: Date.now },

    imageUrl: { type: String, default: null },
    ocrText: { type: String, default: null },
    isSettlement: { type: Boolean, default: false },
    // Set only by clients that save offline first: the ID the phone gave this
    // expense, so sending it twice can't record it twice. Never set to null.
    clientId: { type: String },
  },
  { timestamps: true }
);

// Group expense list (newest first) and per-user analytics lookups. Without
// these, "my expenses" scanned the whole collection on every home page load.
expenseSchema.index({ groupId: 1, date: -1 });
expenseSchema.index({ paidBy: 1 });
expenseSchema.index({ participants: 1 });
// Compound indexes for the dashboard analytics / recent-activity queries
// (equality field first, then the sort field).
expenseSchema.index({ paidBy: 1, date: -1 });
expenseSchema.index({ participants: 1, date: -1 });

// One record per (payer, clientId). Partial: older expenses have no clientId.
expenseSchema.index(
  { paidBy: 1, clientId: 1 },
  { unique: true, partialFilterExpression: { clientId: { $type: "string" } } }
);

export { FX_SOURCES };
export default mongoose.model("Expense", expenseSchema);
