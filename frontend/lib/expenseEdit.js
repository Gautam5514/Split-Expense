// Correcting a posted expense. The server owns the rules and the maths
// (backend controllers/expenseController.js updateExpense); this only decides
// what to offer and sends what changed.
// Keep in step with the app: splitApp lib/expenseEdit.js.
import { amountError, originalOf } from "./fx";

export const isSettlement = (e) =>
  !!e?.isSettlement || String(e?.description || "").toLowerCase().startsWith("settlement");

/** Only the payer changes a bill, never a settle-up, never in a completed group. */
export const canChangeExpense = (expense, group, userId) =>
  !!expense && !!userId && !group?.isCompleted && !isSettlement(expense)
  && String(expense.paidBy?._id || expense.paidBy) === String(userId);

/** Why the amount is fixed for this bill, or "". */
export const amountLock = (expense) => {
  if (expense?.splitType === "itemized") return "This bill is split item by item. To change the amount, delete it and add it again.";
  if (expense?.payers?.length) return "Several people paid this bill. To change the amount, delete it and add it again.";
  return "";
};

/** The amount as it was typed: in the bill's own currency, not the group's. */
export const editableAmount = (expense, groupCurrency) => {
  const orig = originalOf(expense);
  return orig && orig.currency !== groupCurrency
    ? { value: String(orig.amount), currency: orig.currency, field: "originalAmount", rate: expense.fx?.rate || expense.fxRate || null }
    : { value: String(expense?.amount ?? ""), currency: groupCurrency, field: "amount", rate: null };
};

/** { body, errors, amountChanged }: only the fields that differ. */
export function expenseChanges(expense, form, groupCurrency) {
  const errors = {};
  const body = {};
  const description = form.description.trim();
  if (!description) errors.description = "What was it for?";
  else if (description !== expense.description) body.description = description;
  if (form.category !== (expense.category || "general")) body.category = form.category;
  if (form.notes.trim() !== (expense.notes || "")) body.notes = form.notes.trim();

  const was = editableAmount(expense, groupCurrency);
  const typed = String(form.amount).trim();
  const amountChanged = !amountLock(expense) && (typed === "" || Number(typed) !== Number(was.value));
  if (amountChanged) {
    const problem = amountError(typed, was.currency);
    if (problem) errors.amount = problem;
    else if (was.field === "amount" && Number(typed) > 9999999) errors.amount = "That amount is too large.";
    else body[was.field] = typed;
  }
  return { body, errors, amountChanged };
}

/** A server from before amounts could be edited answers 200 and ignores them. */
export const amountWasSaved = (body, saved) =>
  ["amount", "originalAmount"].every((k) => body[k] === undefined || Number(saved?.[k]) === Number(body[k]));
