"use client";

import { useState } from "react";
import { X, Loader2, CreditCard } from "lucide-react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "@/lib/toast";
import { amountError, fmtMoney, originalOf } from "@/lib/fx";

/**
 * "Use amount charged": the payer's card statement shows what the foreign
 * bill actually cost in the group currency. That amount becomes final; the
 * same people keep the same proportions, and the change is kept as a revision.
 */
export default function FxChargedModal({ expense, currency, onClose, onSaved }) {
  const orig = originalOf(expense);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    const problem = amountError(amount, currency);
    if (problem) return setError(problem);
    try {
      setSaving(true);
      await api.patch(`/expenses/${expense._id}/fx`, {
        override: { type: "actual_debit", groupAmount: amount.trim(), ...(reason.trim() && { reason: reason.trim() }) },
      });
      toast.success("Expense updated to the amount charged");
      onSaved?.();
      onClose?.();
    } catch (err) {
      const data = err?.response?.data;
      if (data?.code === "EXPENSE_CHANGED") { toast.error(data.message); onSaved?.(); onClose?.(); return; }
      setError(data?.message || "Couldn't update that expense.");
    } finally {
      setSaving(false);
    }
  };

  const input = "h-11 w-full rounded-xl bg-muted/60 px-3.5 text-sm text-foreground border border-transparent focus:outline-none focus:bg-background focus:border-primary/40 focus:ring-2 focus:ring-primary/15 transition";

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] sm:px-4" onClick={() => !saving && onClose?.()}>
      <motion.form initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onSubmit={save} onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-card shadow-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2"><CreditCard size={17} className="text-primary" /> Use amount charged</h2>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">
              {expense.description}{orig && <> · {fmtMoney(orig.amount, orig.currency)}</>} · now {fmtMoney(expense.amount, currency)}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full text-muted-foreground hover:bg-muted cursor-pointer">
            <X size={16} />
          </button>
        </div>
        <div>
          <label htmlFor="fx-charged" className="block text-xs font-medium text-muted-foreground mb-1.5">{currency} amount on your card statement</label>
          <input id="fx-charged" autoFocus type="text" inputMode="decimal" placeholder="0" value={amount}
            onChange={(e) => { setAmount(e.target.value.replace(/[^\d.]/g, "")); setError(""); }} className={`${input} font-semibold tabular-nums`} />
        </div>
        <div>
          <label htmlFor="fx-reason" className="block text-xs font-medium text-muted-foreground mb-1.5">Note (optional)</label>
          <input id="fx-reason" type="text" maxLength={200} placeholder="e.g. Includes card fee, agreed with the group" value={reason}
            onChange={(e) => setReason(e.target.value)} className={input} />
        </div>
        <p className="text-[11px] text-muted-foreground">
          Agree with the group first, and don&apos;t add card fees again as a separate expense. Everyone&apos;s share changes in the same proportion; settle-ups already made stay as they are.
        </p>
        {error && <p className="text-destructive text-xs">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="h-11 px-5 rounded-xl text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer">Cancel</button>
          <button type="submit" disabled={saving} className="h-11 px-6 flex items-center gap-2 rounded-xl text-sm font-semibold text-primary-foreground bg-primary hover:bg-primary/90 transition disabled:opacity-60 cursor-pointer">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save
          </button>
        </div>
      </motion.form>
    </div>
  );
}
