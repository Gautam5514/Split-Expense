"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import toast from "@/lib/toast";
import { X, Loader2, ImagePlus, Plus, StickyNote, Trash2, ChevronDown, ArrowRightLeft, AlertTriangle, CalendarDays } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { categoriesForGroup, categoryMeta } from "@/lib/groupPresets";
import {
  EXPENSE_CURRENCIES, amountError, todayIn, fmtMoney, fmtDate, SOURCE_LABEL,
  lastCurrency, rememberCurrency, REQUOTE_CODES,
} from "@/lib/fx";

const toBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
  });

const CURRENCY_SYMBOL = { INR: "₹", USD: "$", EUR: "€", GBP: "£", JPY: "¥" };

/**
 * Add expense - kept deliberately simple: what it was for, how much, a
 * category and an optional bill photo. You are always the payer (everyone
 * logs what they paid), and the split is the one chosen when the group was
 * created, so there is nothing else to decide here.
 */
export default function AddExpenseModal({ group, meId, onClose, onSuccess }) {
  const categories = categoriesForGroup(group);
  const currency = group?.settings?.currency || "INR"; // settlement currency
  const tripTz = group?.settings?.tripTimezone || null;
  const today = todayIn(tripTz);
  const receiptRequired = !!group?.settings?.receiptRequired;
  const memberCount = group?.members?.length || 1;
  const splitType = group?.settings?.defaultSplit?.type || "equal";
  const splitText =
    splitType === "shares" ? "by shares" : splitType === "percent" ? "by percentage" : "equally";

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(categories[0] || "general");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [notes, setNotes] = useState("");
  const [showNotes, setShowNotes] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const fileRef = useRef(null);

  // ── Currency paid in (never guessed from location) ──────────────────────
  const [expCurrency, setExpCurrency] = useState(() => {
    const pick = lastCurrency(group?._id, meId) || group?.settings?.defaultExpenseCurrency || currency;
    return EXPENSE_CURRENCIES.includes(pick) ? pick : currency;
  });
  const foreign = expCurrency !== currency;
  const symbol = CURRENCY_SYMBOL[expCurrency] || expCurrency;
  const [date, setDate] = useState(today);
  // reference = published daily rate; actual_debit = what the card charged
  // in the group currency; manual_rate = a rate the group agreed.
  const [mode, setMode] = useState("reference");
  const [debit, setDebit] = useState("");
  const [rate, setRate] = useState("");
  const [quote, setQuote] = useState(null);
  const [quoteState, setQuoteState] = useState("idle"); // idle | loading | ok | error
  const [quoteErr, setQuoteErr] = useState(null);
  const [confirmStale, setConfirmStale] = useState(false);
  const [requote, setRequote] = useState(0);
  const [notice, setNotice] = useState("");
  const quoteSeq = useRef(0);

  const overrideInput = () => {
    if (mode === "actual_debit") return amountError(debit, currency) ? undefined : { type: "actual_debit", groupAmount: debit.trim() };
    if (mode === "manual_rate") return /^\d+(\.\d+)?$/.test(rate.trim()) && Number(rate) > 0 ? { type: "manual_rate", rate: rate.trim() } : undefined;
    return null;
  };

  // Debounced preview: the server prices it and returns a quote we post with.
  useEffect(() => {
    if (!foreign) { setQuote(null); setQuoteState("idle"); setQuoteErr(null); return undefined; }
    const override = overrideInput();
    if (amountError(amount, expCurrency) || !date || override === undefined) {
      setQuote(null); setQuoteState("idle"); setQuoteErr(null);
      return undefined;
    }
    const seq = ++quoteSeq.current;
    setQuoteState("loading");
    const t = setTimeout(async () => {
      try {
        const res = await api.post(`/groups/${group._id}/fx/quote`, {
          amount: amount.trim(), currency: expCurrency, date, ...(override && { override }),
        });
        if (seq !== quoteSeq.current) return;
        setQuote(res.data); setQuoteState("ok"); setQuoteErr(null); setConfirmStale(false);
      } catch (err) {
        if (seq !== quoteSeq.current) return;
        const data = err?.response?.data || {};
        setQuote(null); setQuoteState("error");
        setQuoteErr({ code: data.code || "FX_PROVIDER_DOWN", message: data.message || "Couldn't get a rate right now.", field: data.field });
      }
    }, 450);
    return () => clearTimeout(t);
  }, [foreign, amount, expCurrency, date, mode, debit, rate, requote]);

  const providerFailed = quoteState === "error" && mode === "reference"
    && ["FX_UNAVAILABLE", "FX_PROVIDER_DOWN", "FX_UNSUPPORTED"].includes(quoteErr?.code);

  const clearError = (field) => setErrors((prev) => ({ ...prev, [field]: "" }));

  const validate = () => {
    const e = {};
    const amt = parseFloat(amount);
    if (!description.trim()) e.description = "What was it for?";
    else if (description.trim().length > 200) e.description = "Keep it under 200 characters.";
    const amtErr = amountError(amount, expCurrency);
    if (amtErr) e.amount = amtErr;
    else if (!foreign && amt > 9999999) e.amount = "That amount is too large.";
    if (foreign) {
      if (!date || date > today) e.date = "Pick a date up to today.";
      if (mode === "actual_debit" && amountError(debit, currency)) e.debit = `Enter the ${currency} amount charged.`;
      if (mode === "manual_rate" && !(Number(rate) > 0)) e.rate = `Enter 1 ${expCurrency} = ? ${currency}.`;
      if (!e.amount && !e.debit && !e.rate && quoteState !== "ok") e.fx = quoteState === "loading" ? "Wait for the converted amount." : "Get a converted amount first.";
      if (quote?.needsConfirmation && !confirmStale) e.fx = "Confirm the older rate, or enter one.";
    }
    if (receiptRequired && !file) e.fileUrl = "This group needs a bill photo.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const pickFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setFile(f);
    setPreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
    clearError("fileUrl");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      setLoading(true);
      let fileUrl = null;
      if (file) {
        const uploadRes = await api.post("/upload", {
          file: await toBase64(file),
          folder: "splitwise_receipts",
          resourceType: "auto",
        });
        fileUrl = uploadRes.data?.url;
        if (!fileUrl) throw new Error("Upload failed");
      }
      // No payer / split in the request: the server records me as the payer
      // and applies the group's own split. A foreign bill posts the quote the
      // user is looking at; the server keeps exactly those numbers.
      await api.post("/expenses", {
        groupId: group._id,
        description: description.trim(),
        ...(foreign
          ? { fx: { quoteId: quote.quoteId, amount: amount.trim(), currency: expCurrency, date, ...(quote.needsConfirmation && { confirmStaleRate: true }) } }
          : { amount: parseFloat(amount) }),
        category,
        notes: notes.trim(),
        fileUrl,
      });
      rememberCurrency(group._id, meId, expCurrency);
      onSuccess?.();
      onClose?.();
    } catch (err) {
      const data = err?.response?.data;
      if (foreign && REQUOTE_CODES.includes(data?.code)) {
        // Price again and let the user look before saving - never save a changed amount.
        setQuote(null);
        setNotice(data.message || "The rate changed. Check the new amount and save again.");
        setRequote((n) => n + 1);
      } else if (data?.field) setErrors((prev) => ({ ...prev, [data.field]: data.message }));
      else toast.error(data?.message || err.message || "Failed to add expense");
    } finally {
      setLoading(false);
    }
  };

  const label = "block text-xs font-medium text-muted-foreground mb-1.5";
  const field = (hasError) =>
    `h-11 w-full rounded-xl bg-muted/60 px-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 border focus:outline-none focus:bg-background focus:ring-2 transition ${
      hasError ? "border-destructive/60 focus:ring-destructive/15" : "border-transparent focus:border-primary/40 focus:ring-primary/15"}`;
  const CategoryIcon = categoryMeta(category).Icon;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[2px] sm:px-4"
        onClick={() => !loading && onClose?.()}
      >
        <motion.div
          initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 24, opacity: 0 }}
          transition={{ type: "spring", stiffness: 340, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-card shadow-xl"
        >
          <div className="flex justify-center pt-3 sm:hidden"><div className="w-10 h-1 rounded-full bg-border" /></div>

          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-4 sm:pt-6">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-foreground">Add expense</h2>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                You paid · split {splitText} among {memberCount} in <span className="font-medium text-foreground">{group?.name}</span>
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="Close"
              className="w-8 h-8 shrink-0 flex items-center justify-center rounded-full text-muted-foreground hover:bg-muted cursor-pointer">
              <X size={16} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="px-5 sm:px-6 pt-5 pb-5 sm:pb-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
              {/* Description */}
              <div>
                <label htmlFor="exp-desc" className={label}>Description</label>
                <input id="exp-desc" type="text" autoFocus placeholder="e.g. Dinner, Cab ride" maxLength={200}
                  value={description}
                  onChange={(e) => { setDescription(e.target.value); clearError("description"); }}
                  className={field(errors.description)} />
                {errors.description && <p className="text-destructive text-xs mt-1">{errors.description}</p>}
              </div>

              {/* Amount */}
              <div>
                <label htmlFor="exp-amount" className={label}>Amount</label>
                <div className="flex gap-2">
                  <select aria-label="Currency paid in" value={expCurrency}
                    onChange={(e) => { setExpCurrency(e.target.value); setMode("reference"); setNotice(""); clearError("amount"); }}
                    className={`${field(false)} !w-[84px] shrink-0 px-2.5 font-medium cursor-pointer`}>
                    {EXPENSE_CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <div className="relative flex-1 min-w-0">
                    {symbol.length === 1 && (
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground pointer-events-none">{symbol}</span>
                    )}
                    <input id="exp-amount" type="text" inputMode="decimal" placeholder="0" autoComplete="off"
                      value={amount}
                      onChange={(e) => { setAmount(e.target.value.replace(/[^\d.]/g, "")); clearError("amount"); setNotice(""); }}
                      className={`${field(errors.amount)} ${symbol.length === 1 ? "pl-8" : ""} font-semibold tabular-nums`} />
                  </div>
                </div>
                {errors.amount && <p className="text-destructive text-xs mt-1">{errors.amount}</p>}
              </div>

              {/* Category */}
              <div>
                <label htmlFor="exp-cat" className={label}>Category</label>
                <div className="relative">
                  <CategoryIcon size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                  <select id="exp-cat" value={category} onChange={(e) => setCategory(e.target.value)}
                    className={`${field(false)} appearance-none pl-10 pr-9 cursor-pointer`}>
                    {categories.map((c) => <option key={c} value={c}>{categoryMeta(c).label}</option>)}
                  </select>
                  <ChevronDown size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                </div>
              </div>

              {/* Bill photo */}
              <div>
                <span className={label}>
                  Bill / receipt {receiptRequired ? <span className="text-foreground">(required)</span> : "(optional)"}
                </span>
                {file ? (
                  <div className="h-11 flex items-center gap-2.5 rounded-xl bg-muted/60 pl-1.5 pr-2">
                    {preview
                      ? <img src={preview} alt="" className="w-8 h-8 rounded-lg object-cover" />
                      : <span className="w-8 h-8 rounded-lg bg-background flex items-center justify-center text-[10px] font-bold text-muted-foreground">PDF</span>}
                    <span className="flex-1 min-w-0 truncate text-xs text-foreground">{file.name}</span>
                    <button type="button" onClick={() => { setFile(null); setPreview(null); }} aria-label="Remove bill photo"
                      className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-background cursor-pointer">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => fileRef.current?.click()}
                    className={`h-11 w-full flex items-center justify-center gap-2 rounded-xl border border-dashed text-sm transition cursor-pointer ${
                      errors.fileUrl ? "border-destructive/60 text-destructive" : "border-border text-muted-foreground hover:text-foreground hover:border-primary/40 hover:bg-muted/40"}`}>
                    <ImagePlus size={16} /> Add bill photo
                  </button>
                )}
                <input ref={fileRef} type="file" accept="image/*,.pdf" hidden onChange={pickFile} />
                {errors.fileUrl && <p className="text-destructive text-xs mt-1">{errors.fileUrl}</p>}
              </div>
            </div>

            {foreign && (
              <FxPanel
                currency={currency} expCurrency={expCurrency} today={today}
                date={date} setDate={(v) => { setDate(v); clearError("date"); setNotice(""); }}
                mode={mode} setMode={(m) => { setMode(m); clearError("fx"); setNotice(""); }}
                debit={debit} setDebit={(v) => { setDebit(v.replace(/[^\d.]/g, "")); clearError("debit"); }}
                rate={rate} setRate={(v) => { setRate(v.replace(/[^\d.]/g, "")); clearError("rate"); }}
                quote={quote} quoteState={quoteState} quoteErr={quoteErr} providerFailed={providerFailed}
                confirmStale={confirmStale} setConfirmStale={(v) => { setConfirmStale(v); clearError("fx"); }}
                notice={notice} errors={errors}
              />
            )}

            {/* Note */}
            <div className="mt-4">
              {showNotes ? (
                <div>
                  <label htmlFor="exp-note" className={label}>Note</label>
                  <textarea id="exp-note" rows={2} maxLength={500} autoFocus placeholder="Anything to remember - e.g. invoice no."
                    value={notes} onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-xl bg-muted/60 px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 border border-transparent focus:outline-none focus:bg-background focus:border-primary/40 focus:ring-2 focus:ring-primary/15 resize-none transition" />
                </div>
              ) : (
                <button type="button" onClick={() => setShowNotes(true)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer">
                  <Plus size={13} /> <StickyNote size={13} /> Add note
                </button>
              )}
            </div>

            {/* Actions */}
            <div className="mt-6 flex items-center justify-end gap-2">
              <button type="button" onClick={onClose} disabled={loading}
                className="h-11 px-5 rounded-xl text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition cursor-pointer disabled:opacity-60">
                Cancel
              </button>
              <button type="submit" disabled={loading}
                className="h-11 px-6 flex items-center justify-center gap-2 rounded-xl text-sm font-semibold text-primary-foreground bg-primary hover:bg-primary/90 transition disabled:opacity-60 cursor-pointer">
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading ? (file ? "Uploading…" : "Saving…") : foreign && quote ? `Add ${fmtMoney(quote.groupAmount, currency)}` : "Add expense"}
              </button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

const SEG = "h-8 px-3 rounded-full text-xs font-medium transition cursor-pointer border";

/** Date, how to convert, and the live "THB 1,200 ≈ INR 3,293.52" preview. */
function FxPanel({
  currency, expCurrency, today, date, setDate, mode, setMode, debit, setDebit, rate, setRate,
  quote, quoteState, quoteErr, providerFailed, confirmStale, setConfirmStale, notice, errors,
}) {
  const input = (err) =>
    `h-10 w-full rounded-xl bg-background px-3 text-sm text-foreground border focus:outline-none focus:ring-2 transition ${
      err ? "border-destructive/60 focus:ring-destructive/15" : "border-border focus:border-primary/40 focus:ring-primary/15"}`;
  const modes = [
    ["reference", "Daily rate"],
    ["actual_debit", "Use amount charged"],
    ["manual_rate", "Enter rate"],
  ];
  return (
    <div className="mt-4 rounded-2xl border border-border bg-muted/30 p-3.5 space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-[170px]">
          <label htmlFor="exp-date" className="block text-xs font-medium text-muted-foreground mb-1.5">
            <CalendarDays size={12} className="inline -mt-0.5 mr-1" />Date paid
          </label>
          <input id="exp-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className={input(errors.date)} />
        </div>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="How to convert">
          {modes.map(([key, text]) => (
            <button key={key} type="button" role="radio" aria-checked={mode === key} onClick={() => setMode(key)}
              className={`${SEG} ${mode === key ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:text-foreground hover:bg-muted"}`}>
              {text}
            </button>
          ))}
        </div>
      </div>
      {errors.date && <p className="text-destructive text-xs">{errors.date}</p>}

      {mode === "actual_debit" && (
        <div>
          <label htmlFor="exp-debit" className="block text-xs font-medium text-muted-foreground mb-1.5">
            {currency} amount on your card statement (fees included, if the group agrees)
          </label>
          <input id="exp-debit" type="text" inputMode="decimal" placeholder="0" value={debit} onChange={(e) => setDebit(e.target.value)}
            className={`${input(errors.debit)} tabular-nums font-semibold`} />
          {errors.debit && <p className="text-destructive text-xs mt-1">{errors.debit}</p>}
        </div>
      )}
      {mode === "manual_rate" && (
        <div>
          <label htmlFor="exp-rate" className="block text-xs font-medium text-muted-foreground mb-1.5">1 {expCurrency} = ? {currency}</label>
          <input id="exp-rate" type="text" inputMode="decimal" placeholder="0.00" value={rate} onChange={(e) => setRate(e.target.value)}
            className={`${input(errors.rate)} tabular-nums`} />
          {errors.rate && <p className="text-destructive text-xs mt-1">{errors.rate}</p>}
        </div>
      )}

      <div aria-live="polite" className="min-h-[40px]">
        {quoteState === "loading" && (
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 size={13} className="animate-spin" /> Converting…</p>
        )}
        {quoteState === "ok" && quote && (
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-foreground tabular-nums">
              <ArrowRightLeft size={14} className="text-primary shrink-0" />
              {fmtMoney(quote.originalAmount, quote.originalCurrency)} ≈ {fmtMoney(quote.groupAmount, quote.groupCurrency)}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {SOURCE_LABEL[quote.source] || "Rate"} · 1 {quote.originalCurrency} = {quote.rate} {quote.groupCurrency}
              {quote.source === "frankfurter" && <> · {fmtDate(quote.effectiveDate)}</>}
              {quote.source === "frankfurter" && quote.effectiveDate !== quote.requestedDate && (
                <> (latest published before {fmtDate(quote.requestedDate)})</>
              )}
            </p>
            {quote.needsConfirmation && (
              <label className="mt-2 flex items-start gap-2 text-xs text-amber-700 dark:text-amber-400 cursor-pointer">
                <input type="checkbox" checked={confirmStale} onChange={(e) => setConfirmStale(e.target.checked)} className="mt-0.5 accent-amber-600" />
                This rate is {quote.rateAgeDays} days older than the expense. Use it anyway, or enter a rate or the amount charged.
              </label>
            )}
          </div>
        )}
        {quoteState === "error" && quoteErr && (
          <div className="flex items-start gap-2 text-xs text-destructive">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>
              {quoteErr.message}
              {providerFailed && (
                <span className="block mt-1.5 space-x-1.5">
                  <button type="button" onClick={() => setMode("actual_debit")} className={`${SEG} border-border text-foreground hover:bg-muted`}>Use amount charged</button>
                  <button type="button" onClick={() => setMode("manual_rate")} className={`${SEG} border-border text-foreground hover:bg-muted`}>Enter rate</button>
                </span>
              )}
            </span>
          </div>
        )}
        {quoteState === "idle" && (
          <p className="text-xs text-muted-foreground">Enter the {expCurrency} amount to see it in {currency}. Balances and settle-ups stay in {currency}.</p>
        )}
      </div>
      {notice && <p className="text-xs font-medium text-amber-700 dark:text-amber-400">{notice}</p>}
      {errors.fx && <p className="text-destructive text-xs">{errors.fx}</p>}
    </div>
  );
}
