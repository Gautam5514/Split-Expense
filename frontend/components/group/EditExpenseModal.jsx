"use client";

import { useState } from "react";
import { X, Loader2, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import toast from "@/lib/toast";
import { fmtMoney } from "@/lib/fx";
import { amountLock, amountWasSaved, editableAmount, expenseChanges } from "@/lib/expenseEdit";
import { categoriesForGroup, categoryMeta } from "@/lib/groupPresets";

const OFFLINE = "Couldn't reach the server. Check your internet and try again.";

/**
 * The payer corrects a posted expense (a mistyped amount, the name, the
 * category) or deletes it. The split keeps the same people and the same rule.
 */
export default function EditExpenseModal({ expense, group, currency, onClose, onSaved }) {
  const start = editableAmount(expense, currency);
  const [form, setForm] = useState({
    description: expense.description || "", amount: start.value,
    category: expense.category || "general", notes: expense.notes || "",
  });
  const [errors, setErrors] = useState({});
  const [confirming, setConfirming] = useState(null); // "save" | "delete"
  const [busy, setBusy] = useState(false);

  const lock = amountLock(expense);
  const { amountChanged } = expenseChanges(expense, form, currency);
  const categories = [...new Set([...categoriesForGroup(group), expense.category || "general"])];
  const change = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "", form: "" }));
    setConfirming(null);
  };

  const run = async (request, done, body = {}) => {
    try {
      setBusy(true);
      const { data } = await request();
      if (!amountWasSaved(body, data)) {
        onSaved?.();
        setConfirming(null);
        setErrors({ amount: "The new amount wasn't saved. Please try again later." });
        return;
      }
      toast.success(done);
      onSaved?.();
      onClose?.();
    } catch (err) {
      const data = err?.response?.data;
      if (data?.code === "EXPENSE_CHANGED" || err?.response?.status === 404) {
        toast.error("This expense was just changed or removed. Check it and try again.");
        onSaved?.();
        onClose?.();
        return;
      }
      const message = data?.message || OFFLINE;
      setConfirming(null);
      const key = data?.field === "originalAmount" ? "amount" : data?.field;
      setErrors(["description", "amount"].includes(key) ? { [key]: message } : { form: message });
    } finally {
      setBusy(false);
    }
  };

  const save = (e) => {
    e.preventDefault();
    if (busy) return;
    const { body, errors: problems } = expenseChanges(expense, form, currency);
    if (Object.keys(problems).length) { setErrors(problems); return; }
    if (!Object.keys(body).length) { onClose?.(); return; }
    if (confirming !== "save") { setConfirming("save"); return; }
    void run(() => api.patch(`/expenses/${expense._id}`, body), "Expense updated", body);
  };
  const remove = () => void run(() => api.delete(`/expenses/${expense._id}`), "Expense deleted");

  const input = "h-11 w-full rounded-xl bg-muted/60 px-3.5 text-base sm:text-sm text-foreground border border-transparent focus:outline-none focus:bg-background focus:border-primary/40 focus:ring-2 focus:ring-primary/15 transition";
  const label = "block text-xs font-medium text-muted-foreground mb-1.5";
  const quiet = "h-11 px-5 rounded-xl text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer disabled:opacity-60";

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] sm:px-4" onClick={() => !busy && onClose?.()}>
      <motion.form initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onSubmit={save} onClick={(e) => e.stopPropagation()}
        role="dialog" aria-modal="true" aria-labelledby="edit-expense-title" noValidate
        className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-card shadow-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="edit-expense-title" className="text-lg font-semibold text-foreground">Edit expense</h2>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full text-muted-foreground hover:bg-muted cursor-pointer">
            <X size={16} />
          </button>
        </div>
        <div>
          <label htmlFor="edit-description" className={label}>What was it for?</label>
          <input id="edit-description" type="text" maxLength={200} value={form.description}
            onChange={(e) => change("description", e.target.value)} className={input} />
          {errors.description && <p className="text-destructive text-xs mt-1">{errors.description}</p>}
        </div>
        <div>
          {lock ? (
            <p className="text-xs text-muted-foreground">{fmtMoney(expense.amount, currency)}. {lock}</p>
          ) : (
            <>
              <label htmlFor="edit-amount" className={label}>Amount ({start.currency})</label>
              <input id="edit-amount" type="text" inputMode="decimal" value={form.amount}
                onChange={(e) => change("amount", e.target.value.replace(/[^\d.]/g, ""))} className={`${input} font-semibold tabular-nums`} />
            </>
          )}
          {errors.amount && <p className="text-destructive text-xs mt-1">{errors.amount}</p>}
          {amountChanged && !errors.amount && (
            <p className="text-[11px] text-muted-foreground mt-1.5">
              {start.rate ? `Same rate: 1 ${start.currency} = ${start.rate} ${currency}. ` : ""}
              Everyone&apos;s share and balance will change, and the group is told. Settle-ups already made stay as they are.
            </p>
          )}
        </div>
        <div>
          <label htmlFor="edit-category" className={label}>Category</label>
          <select id="edit-category" value={form.category} onChange={(e) => change("category", e.target.value)} className={`${input} cursor-pointer`}>
            {categories.map((c) => <option key={c} value={c}>{categoryMeta(c).label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="edit-notes" className={label}>Note (optional)</label>
          <input id="edit-notes" type="text" maxLength={500} value={form.notes} onChange={(e) => change("notes", e.target.value)} className={input} />
        </div>
        {errors.form && <p className="text-destructive text-xs">{errors.form}</p>}
        {confirming === "save" ? (
          <div className="space-y-3">
            <p className="text-sm font-medium text-foreground">
              {amountChanged
                ? `Are you sure? ${fmtMoney(start.value, start.currency)} will change to ${fmtMoney(form.amount, start.currency)}.`
                : "Are you sure you want to save these changes?"}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirming(null)} disabled={busy} className={quiet}>Go back</button>
              <button key="confirm-save" type="submit" disabled={busy} className="h-11 px-6 flex items-center gap-2 rounded-xl text-sm font-semibold text-primary-foreground bg-primary hover:bg-primary/90 transition disabled:opacity-60 cursor-pointer">
                {busy && <Loader2 className="w-4 h-4 animate-spin" />} Yes, save
              </button>
            </div>
          </div>
        ) : confirming === "delete" ? (
          <div className="space-y-3">
            <p className="text-sm font-medium text-destructive">Delete &quot;{expense.description}&quot; for everyone? Balances will change. This can&apos;t be undone.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirming(null)} disabled={busy} className={quiet}>Keep it</button>
              <button type="button" onClick={remove} disabled={busy} className="h-11 px-6 flex items-center gap-2 rounded-xl text-sm font-semibold text-white bg-destructive hover:bg-destructive/90 transition disabled:opacity-60 cursor-pointer">
                {busy && <Loader2 className="w-4 h-4 animate-spin" />} Yes, delete
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setConfirming("delete")} disabled={busy}
              className="h-11 px-3 -ml-3 mr-auto flex items-center gap-1.5 rounded-xl text-sm font-semibold text-destructive hover:bg-destructive/10 transition disabled:opacity-60 cursor-pointer">
              <Trash2 size={15} /> Delete
            </button>
            <button type="button" onClick={onClose} disabled={busy} className={quiet}>Cancel</button>
            <button type="submit" disabled={busy} className="h-11 px-6 flex items-center gap-2 rounded-xl text-sm font-semibold text-primary-foreground bg-primary hover:bg-primary/90 transition disabled:opacity-60 cursor-pointer">
              Save
            </button>
          </div>
        )}
      </motion.form>
    </div>
  );
}
