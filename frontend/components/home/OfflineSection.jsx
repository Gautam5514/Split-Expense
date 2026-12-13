"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import {
  BedDouble, CarTaxiFront, Check, CircleAlert, CloudOff, CloudUpload, Coffee, CopyCheck,
  Lock, Plus, RefreshCw, Smartphone, Utensils, Waves, Wifi, WifiOff,
} from "lucide-react";
import { PlayStoreButton } from "@/components/PlayStoreLink";
import { GRAIN } from "./AutopilotSection";

/* Home-page offline showcase: a phone you can disconnect, then the promises
   behind it.

   Offline adding is in the Android app only, so the copy says so. Every line
   here mirrors what the app does (splitApp lib/offline): saved on the phone
   first, sent while the app is open, recorded once, split frozen at the time
   of adding, kept with a reason if the server refuses it. The labels inside
   the phone are the app's own. Change them together. */

const HOTEL = { id: "hotel", title: "Hotel stay", amount: 9600, icon: BedDouble };

// What the demo's "Add expense" button adds, in order.
const QUEUE = [
  { id: "dinner", title: "Dinner at the shack", amount: 2400, icon: Utensils },
  { id: "cab", title: "Cab to Baga", amount: 840, icon: CarTaxiFront },
  { id: "boat", title: "Boat ride", amount: 1500, icon: Waves },
  { id: "chai", title: "Chai stop", amount: 160, icon: Coffee },
];

const SYNC_MS = 1100;

const STEPS = [
  { label: "No signal", detail: "Add the expense as usual, receipt photo and all." },
  { label: "Saved on your phone", detail: "It waits under “Not synced yet”." },
  { label: "Back online", detail: "It syncs by itself while the app is open." },
];

const FEATURES = [
  { icon: Smartphone, title: "Saved on your phone first", text: "Every new expense is written to your phone before anything is sent, so a dropped connection can't swallow it." },
  { icon: RefreshCw, title: "Syncs by itself", text: "When the connection returns, waiting expenses are sent while the app is open. No retyping." },
  { icon: CopyCheck, title: "Never counted twice", text: "A weak signal may mean several tries. Each expense carries its own ID, so the group records it once." },
  { icon: Lock, title: "Split exactly as you saw it", text: "People, shares and currency are locked in when you add it, even if someone joins before you reconnect." },
  { icon: CircleAlert, title: "Nothing silently dropped", text: "If an expense can't be recorded, it stays on your phone with the reason, ready to edit, retry or delete." },
  { icon: CloudOff, title: "Your groups stay readable", text: "Stay signed in and check the last saved groups, expenses and balances with no internet at all." },
];

const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;

export default function OfflineSection() {
  return (
    <section className="bg-[#030303] px-3 py-16 sm:px-5 sm:py-24" aria-labelledby="offline-home-title">
      <div
        className="relative mx-auto max-w-7xl overflow-hidden rounded-[28px] ring-1 ring-inset ring-white/[0.08] sm:rounded-[36px]"
        style={{
          background:
            "radial-gradient(55% 40% at 82% 18%, rgba(34,211,238,0.16) 0%, transparent 70%), radial-gradient(50% 35% at 0% 100%, rgba(167,139,250,0.14) 0%, transparent 70%), linear-gradient(180deg, #0A0D11 0%, #0B1216 55%, #0A0C10 100%)",
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35] mix-blend-soft-light"
          style={{ backgroundImage: GRAIN }}
          aria-hidden="true"
        />

        <div className="relative grid items-center gap-12 px-5 pt-12 sm:px-10 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:px-16 lg:pt-20">
          {/* copy */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="text-center lg:text-left"
          >
            <p className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/[0.07] px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-300">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" /> Offline mode · Android app
            </p>
            <h2
              id="offline-home-title"
              className="mt-5 text-[2.5rem] font-semibold leading-[1.02] tracking-[-0.04em] text-white sm:text-6xl"
            >
              No signal?
              <br />
              <span className="bg-gradient-to-r from-cyan-300 via-sky-300 to-violet-300 bg-clip-text text-transparent">
                Keep splitting.
              </span>
            </h2>
            <p className="mx-auto mt-5 max-w-lg text-[15px] leading-relaxed text-white/60 sm:text-lg lg:mx-0">
              On a mountain road, in a basement café or roaming without data, add the bill the moment it happens.
              SplitEase keeps it safe on your phone and syncs it when you&apos;re back.
            </p>

            <ol className="mx-auto mt-9 max-w-md text-left lg:mx-0">
              {STEPS.map((step, i) => (
                <li key={step.label} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < STEPS.length - 1 && (
                    <span className="absolute bottom-1 left-[15px] top-9 w-px bg-gradient-to-b from-cyan-300/40 to-white/5" aria-hidden="true" />
                  )}
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-cyan-300/30 bg-cyan-300/10 font-mono text-xs font-bold text-cyan-200">
                    {i + 1}
                  </span>
                  <div className="pt-0.5">
                    <p className="text-[15px] font-semibold text-white">{step.label}</p>
                    <p className="mt-0.5 text-sm leading-snug text-white/50">{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </motion.div>

          <PhoneDemo />
        </div>

        {/* the promises */}
        <ul className="relative mt-14 grid gap-3 px-3 sm:grid-cols-2 sm:px-6 lg:mt-20 lg:grid-cols-3 lg:px-10">
          {FEATURES.map(({ icon: Icon, title, text }, i) => (
            <motion.li
              key={title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.6, delay: (i % 3) * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.025] p-5 transition-colors duration-300 hover:border-cyan-300/30 hover:bg-white/[0.045] sm:p-6"
            >
              <span className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/50 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" aria-hidden="true" />
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-cyan-300/20 to-violet-300/10 ring-1 ring-inset ring-white/10">
                <Icon className="h-[18px] w-[18px] text-cyan-200" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold text-white">{title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/50">{text}</p>
            </motion.li>
          ))}
        </ul>

        <div className="relative flex flex-col items-center gap-5 px-6 pb-10 pt-9 text-center sm:pb-12 lg:flex-row lg:justify-between lg:px-12 lg:text-left">
          <p className="max-w-2xl text-[12.5px] leading-relaxed text-white/45">
            Open a group once while online so it&apos;s ready offline. Balances update after your expenses sync.
            Settling up, creating or joining groups and editing synced expenses need internet.
          </p>
          <PlayStoreButton className="shrink-0" />
        </div>
      </div>
    </section>
  );
}

/* A small working model of the app's group screen. It plays one round by itself
   when scrolled into view (offline, two bills, back online), and stops the
   moment the visitor takes over. */
function PhoneDemo() {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const timers = useRef([]);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const [online, setOnline] = useState(false);
  const [pending, setPending] = useState([]);
  const [synced, setSynced] = useState([HOTEL]);

  const stopScript = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(() => {
    if (!inView) return;
    const at = (ms, run) => timers.current.push(setTimeout(run, ms));
    if (reduce) {
      // No story for reduced motion: show two bills waiting.
      at(0, () => setPending(QUEUE.slice(0, 2)));
    } else {
      at(700, () => setPending(QUEUE.slice(0, 1)));
      at(2100, () => setPending(QUEUE.slice(0, 2)));
      at(4600, () => setOnline(true));
    }
    return stopScript;
  }, [inView, reduce]);

  // Online with bills waiting: send them one at a time, oldest first.
  useEffect(() => {
    if (!online || !pending.length) return;
    const t = setTimeout(() => {
      const [first] = pending;
      setPending((list) => list.filter((e) => e.id !== first.id));
      setSynced((list) => [first, ...list.filter((e) => e.id !== first.id)]);
    }, SYNC_MS);
    return () => clearTimeout(t);
  }, [online, pending]);

  const next = QUEUE.find((e) => ![...pending, ...synced].some((x) => x.id === e.id));

  const add = () => {
    stopScript();
    if (next) {
      setPending((list) => [...list, next]);
    } else {
      setPending([]);
      setSynced([HOTEL]);
    }
  };

  const connect = (value) => {
    stopScript();
    setOnline(value);
  };

  const total = synced.reduce((sum, e) => sum + e.amount, 0);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto w-full max-w-[330px]"
    >
      {/* the internet switch */}
      <div role="group" aria-label="Demo connection" className="mx-auto mb-5 flex w-fit rounded-full border border-white/10 bg-black/40 p-1">
        {[
          { value: false, label: "Offline", Icon: WifiOff, on: "bg-amber-300 text-[#1c1404]" },
          { value: true, label: "Online", Icon: Wifi, on: "bg-emerald-300 text-[#04170f]" },
        ].map(({ value, label, Icon, on }) => (
          <button
            key={label}
            type="button"
            aria-pressed={online === value}
            onClick={() => connect(value)}
            className={`flex items-center gap-2 rounded-full px-5 py-2 text-[13px] font-bold transition-colors ${online === value ? on : "text-white/55 hover:text-white"}`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      <div className="rounded-[44px] border border-white/15 bg-gradient-to-b from-[#23262d] to-[#101216] p-2 shadow-[0_50px_100px_-40px_rgba(34,211,238,0.35)]">
        <div className="flex h-[548px] flex-col overflow-hidden rounded-[36px] bg-[#090A0D] px-4 pb-4 pt-3">
          <div className="flex items-center justify-between px-1 text-[11px] font-semibold text-white/70" aria-hidden="true">
            <span className="tabular-nums">9:41</span>
            <span className="h-[18px] w-[74px] rounded-full bg-black" />
            {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5 text-amber-300" />}
          </div>

          <p className="mt-4 text-xl font-semibold tracking-tight text-white">Goa trip</p>
          <p className="mt-1 flex h-4 items-center gap-1.5 text-[11.5px] font-medium text-white/50" aria-live="polite">
            {online ? (
              "4 members"
            ) : (
              <>
                <CloudOff className="h-3.5 w-3.5" aria-hidden="true" /> Offline · balances exclude unsynced expenses
              </>
            )}
          </p>

          <div className="mt-3 rounded-2xl border border-white/[0.07] bg-gradient-to-br from-cyan-400/[0.14] to-violet-400/[0.08] px-4 py-3">
            <p className="text-[11px] font-medium text-white/50">Group spend</p>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums text-white">{rupees(total)}</p>
          </div>

          <div className="mt-4 min-h-0 flex-1 overflow-hidden">
            {pending.length > 0 && (
              <>
                <ListLabel>Not synced yet</ListLabel>
                <ul>
                  <AnimatePresence initial={false}>
                    {pending.map((e, i) => (
                      <Row
                        key={e.id}
                        expense={e}
                        icon={CloudUpload}
                        spin={online && i === 0}
                        status={!online ? "Waiting for internet" : i === 0 ? "Syncing…" : "Will sync shortly"}
                        tone={online ? "text-cyan-300" : "text-amber-300"}
                      />
                    ))}
                  </AnimatePresence>
                </ul>
              </>
            )}

            <ListLabel>Expenses</ListLabel>
            <ul>
              <AnimatePresence initial={false}>
                {synced.map((e) => (
                  <Row key={e.id} expense={e} icon={e.icon} status="Synced" tone="text-emerald-300" done />
                ))}
              </AnimatePresence>
            </ul>
          </div>

          <button
            type="button"
            onClick={add}
            className="mt-3 flex shrink-0 items-center justify-center gap-2 rounded-full bg-white py-3 text-[13px] font-bold text-[#0b0d10] transition hover:bg-white/90"
          >
            {next ? <Plus className="h-4 w-4" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
            {next ? "Add expense" : "Start over"}
          </button>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-white/40">Try it: go offline, add a bill, then reconnect.</p>
    </motion.div>
  );
}

function ListLabel({ children }) {
  return <p className="mb-1.5 mt-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35">{children}</p>;
}

function Row({ expense, icon: Icon, status, tone, spin, done }) {
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      className="mb-1.5 flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/[0.07]">
        {spin ? (
          <RefreshCw className={`h-4 w-4 motion-safe:animate-spin ${tone}`} aria-hidden="true" />
        ) : (
          <Icon className={`h-4 w-4 ${done ? "text-white/70" : tone}`} aria-hidden="true" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-white">{expense.title}</p>
        <p className={`mt-0.5 flex items-center gap-1 text-[11px] font-medium ${tone}`}>
          {done && <Check className="h-3 w-3" aria-hidden="true" />}
          {status}
        </p>
      </div>
      <span className="text-[13px] font-semibold tabular-nums text-white">{rupees(expense.amount)}</span>
    </motion.li>
  );
}
