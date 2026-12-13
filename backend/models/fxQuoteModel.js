import mongoose from "mongoose";

/**
 * A priced preview of a foreign-currency expense. The client shows it
 * ("THB 1,200 ≈ INR 3,293.52"), then posts the expense with its id; the
 * server posts exactly these numbers or asks for a new preview - it never
 * re-prices silently. Bound to one user, group, currency pair, amount and date.
 */
const fxQuoteSchema = new mongoose.Schema(
  {
    groupId: { type: mongoose.Schema.Types.ObjectId, ref: "Group", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    originalCurrency: { type: String, required: true },
    originalMinorUnit: { type: Number, required: true },
    originalAmountMinor: { type: String, required: true },
    groupCurrency: { type: String, required: true },
    groupMinorUnit: { type: Number, required: true },
    groupAmountMinor: { type: String, required: true },
    rate: { type: String, required: true },
    source: { type: String, enum: ["same_currency", "frankfurter", "manual_rate", "actual_debit"], required: true },
    provider: { type: String, default: null },
    requestedDate: { type: String, required: true },
    effectiveDate: { type: String, required: true },
    rateAgeDays: { type: Number, default: 0 },
    needsConfirmation: { type: Boolean, default: false },
    overrideReason: { type: String, default: null },
    quotedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: false }
);

// Mongo drops quotes a day after they expire.
fxQuoteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

export default mongoose.model("FxQuote", fxQuoteSchema);
