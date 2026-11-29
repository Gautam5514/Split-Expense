"use client";

import SectionHeading from "./SectionHeading";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight, BedDouble, Bike, CarTaxiFront, CheckCircle2, ChevronLeft, ChevronRight, Coffee,
  MessageCircle, PieChart, Plus, ReceiptText, Users, Utensils, Wallet, Waves,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const SLIDES = [
  {
    id: "laptop",
    tag: "DESKTOP WEBAPP",
    title: "Widescreen Command Center",
    shortTitle: "Desktop command",
    desc: "Manage your group trips, calculate complex split percentages, and track overall spending profiles on a unified desktop interface built for power users.",
    imageSrc: "/laptop.webp",
    features: ["Full screen overview of split ledgers", "Detailed graphical expense analytics", "Multi-group dashboard view"],
  },
  {
    id: "tablet",
    tag: "TABLET EXPERIENCE",
    title: "Lounge & Audit Comfort",
    shortTitle: "Tablet review",
    desc: "Review room audits and examine receipt details on a highly responsive tablet canvas. Settle balances from a couch, a hammock, or anywhere you unwind.",
    imageSrc: "/tablet.webp",
    features: ["Interactive room balance visualizers", "Pinch-to-zoom scanned receipt viewer", "Quick swipe navigation between screens"],
  },
  {
    id: "mobile",
    tag: "MOBILE COMPANION",
    title: "Split on the Go",
    shortTitle: "Mobile companion",
    desc: "Log cost splits in seconds from the taxi, ticket line, or restaurant. Attach a receipt photo and confirm settlements directly from your phone.",
    imageSrc: "/mobile.webp",
    features: ["Attach receipt photos to any expense", "QR & link invites to join instantly", "Two-party settlements confirmed in-app"],
  },
];

/* Desktop: a live sync stage. Three devices drawn in code share one group
   ledger. Add an expense from any of them (its own + button, or the buttons
   underneath) and the row shows up there first, then a pulse runs along the
   rail and the same row lands on the other two. It plays once by itself when
   it scrolls into view, then it is the visitor's to use.

   Everything inside the stage is sized in cqw (1cqw = 1% of the stage width),
   so the devices and their text scale together. */

const START = [
  { id: "hotel", title: "Hotel stay", by: "Aman", amount: 9600, icon: BedDouble },
  { id: "cab", title: "Cab to Baga", by: "you", amount: 840, icon: CarTaxiFront },
];

// Added one at a time; after the last one the ledger starts over.
const QUEUE = [
  { id: "dinner", title: "Dinner at the shack", by: "you", amount: 2400, icon: Utensils },
  { id: "scooter", title: "Scooter rent", by: "Priya", amount: 1200, icon: Bike },
  { id: "para", title: "Parasailing", by: "Rohit", amount: 3000, icon: Waves },
  { id: "breakfast", title: "Breakfast", by: "you", amount: 640, icon: Coffee },
];

const MEMBERS = 4;

// Left to right, as they stand on the stage. `x` is where each one meets the rail (cqw).
const DEVICES = [
  { id: "tablet", name: "Tablet", x: 16.5, blurb: "Roomy enough to go through receipts and balances from the couch." },
  { id: "laptop", name: "Desktop", x: 50, blurb: "The full picture: every group, the charts and the long ledger on one wide screen." },
  { id: "mobile", name: "Mobile", x: 84.75, blurb: "Log a bill from the cab or the table, before anyone forgets it." },
];

const rupees = (n) => `₹${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

const ROW_SIZE = {
  laptop: { row: "gap-[0.8cqw] rounded-[0.6cqw] px-[0.8cqw] py-[0.55cqw]", tile: "h-[2.2cqw] w-[2.2cqw] rounded-[0.5cqw]", icon: "h-[1.1cqw] w-[1.1cqw]", title: "text-[0.92cqw]", sub: "text-[0.72cqw]", amount: "text-[0.95cqw]" },
  tablet: { row: "gap-[0.7cqw] rounded-[0.55cqw] px-[0.7cqw] py-[0.5cqw]", tile: "h-[2cqw] w-[2cqw] rounded-[0.45cqw]", icon: "h-[1cqw] w-[1cqw]", title: "text-[0.84cqw]", sub: "text-[0.66cqw]", amount: "text-[0.86cqw]" },
  mobile: { row: "gap-[0.55cqw] rounded-[0.5cqw] px-[0.55cqw] py-[0.45cqw]", tile: "h-[1.7cqw] w-[1.7cqw] rounded-[0.4cqw]", icon: "h-[0.85cqw] w-[0.85cqw]", title: "text-[0.74cqw]", sub: "text-[0.58cqw]", amount: "text-[0.76cqw]" },
};

function LedgerRows({ rows, max, flash, size }) {
  const z = ROW_SIZE[size];
  return (
    <ul className="flex flex-col gap-[0.45cqw]">
      <AnimatePresence initial={false}>
        {rows.slice(0, max).map((e) => {
          const Icon = e.icon;
          const mark = flash?.key === e.key ? flash.kind : null;
          return (
            <motion.li
              key={e.key}
              layout="position"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className={`flex items-center border transition-colors duration-700 ${z.row} ${
                mark ? "border-cyan-600 bg-cyan-600/10" : "border-white/[0.06] bg-white/[0.03]"
              }`}
            >
              <span className={`grid shrink-0 place-items-center bg-white/[0.06] text-white/65 ${z.tile}`}>
                <Icon className={z.icon} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate font-medium leading-tight text-white/90 ${z.title}`}>{e.title}</span>
                <span className={`block truncate leading-tight ${z.sub} ${mark ? "text-cyan-400" : "text-white/40"}`}>
                  {mark === "added" ? "Added here" : mark === "synced" ? "Synced just now" : `Paid by ${e.by}`}
                </span>
              </span>
              <span className={`shrink-0 font-semibold tabular-nums text-white/90 ${z.amount}`}>{rupees(e.amount)}</span>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </ul>
  );
}

function Stat({ label, value, className = "", labelClass, valueClass }) {
  return (
    <div className={className}>
      <p className={`uppercase tracking-[0.12em] text-white/40 ${labelClass}`}>{label}</p>
      <p className={`font-semibold tabular-nums leading-tight text-white ${valueClass}`}>{value}</p>
    </div>
  );
}

function LaptopScreen({ rows, flash, onAdd }) {
  const total = rows.reduce((sum, e) => sum + e.amount, 0);
  return (
    <div className="grid h-full grid-cols-[4.6cqw_1fr_14cqw]">
      <div className="flex flex-col items-center gap-[1.1cqw] border-r border-white/[0.06] py-[1.2cqw]">
        <span className="grid h-[2.2cqw] w-[2.2cqw] place-items-center rounded-[0.6cqw] bg-cyan-600 text-white">
          <Wallet className="h-[1.2cqw] w-[1.2cqw]" strokeWidth={2} aria-hidden="true" />
        </span>
        {[Users, ReceiptText, MessageCircle, PieChart].map((Icon, i) => (
          <Icon key={i} className={`h-[1.25cqw] w-[1.25cqw] ${i === 1 ? "text-cyan-400" : "text-white/30"}`} strokeWidth={1.7} aria-hidden="true" />
        ))}
      </div>
      <div className="min-w-0 p-[1.5cqw]">
        <div className="mb-[1.1cqw] flex items-center justify-between gap-[1cqw]">
          <div className="min-w-0">
            <p className="truncate text-[1.25cqw] font-semibold leading-tight tracking-tight text-white">Goa Trip 2026</p>
            <p className="text-[0.75cqw] text-white/40">Trip · {MEMBERS} members</p>
          </div>
          <button
            type="button"
            onClick={onAdd}
            aria-label="Add an expense from the desktop"
            className="inline-flex shrink-0 cursor-pointer items-center gap-[0.4cqw] rounded-[0.55cqw] bg-cyan-600 px-[0.9cqw] py-[0.5cqw] text-[0.8cqw] font-semibold text-white transition-colors hover:bg-cyan-500"
          >
            <Plus className="h-[0.95cqw] w-[0.95cqw]" strokeWidth={2.4} aria-hidden="true" /> Add expense
          </button>
        </div>
        <LedgerRows rows={rows} max={6} flash={flash} size="laptop" />
      </div>
      <div className="flex flex-col gap-[1.2cqw] border-l border-white/[0.06] bg-white/[0.02] p-[1.3cqw]">
        <Stat label="Group total" value={rupees(total)} labelClass="text-[0.62cqw]" valueClass="mt-[0.3cqw] text-[1.7cqw]" />
        <Stat label="Your share" value={rupees(total / MEMBERS)} labelClass="text-[0.62cqw]" valueClass="mt-[0.3cqw] text-[1.15cqw]" />
        <Stat label="Bills" value={rows.length} labelClass="text-[0.62cqw]" valueClass="mt-[0.3cqw] text-[1.15cqw]" />
        <p className="mt-auto flex items-center gap-[0.45cqw] text-[0.68cqw] text-white/45">
          <span className="h-[0.45cqw] w-[0.45cqw] rounded-full bg-cyan-500" /> Live on 3 screens
        </p>
      </div>
    </div>
  );
}

function TabletScreen({ rows, flash, onAdd }) {
  const total = rows.reduce((sum, e) => sum + e.amount, 0);
  return (
    <div className="flex h-full flex-col p-[1.3cqw]">
      <div className="flex items-center justify-between gap-[0.8cqw]">
        <div className="min-w-0">
          <p className="truncate text-[1.1cqw] font-semibold leading-tight tracking-tight text-white">Goa Trip 2026</p>
          <p className="text-[0.68cqw] text-white/40">Trip · {MEMBERS} members</p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          aria-label="Add an expense from the tablet"
          className="grid h-[2.2cqw] w-[2.2cqw] shrink-0 cursor-pointer place-items-center rounded-[0.55cqw] bg-cyan-600 text-white transition-colors hover:bg-cyan-500"
        >
          <Plus className="h-[1.1cqw] w-[1.1cqw]" strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>
      <div className="my-[1.1cqw] grid grid-cols-2 gap-[0.6cqw]">
        <Stat label="Group total" value={rupees(total)} className="rounded-[0.6cqw] border border-white/[0.06] bg-white/[0.03] p-[0.8cqw]" labelClass="text-[0.56cqw]" valueClass="mt-[0.25cqw] text-[1.15cqw]" />
        <Stat label="Your share" value={rupees(total / MEMBERS)} className="rounded-[0.6cqw] border border-white/[0.06] bg-white/[0.03] p-[0.8cqw]" labelClass="text-[0.56cqw]" valueClass="mt-[0.25cqw] text-[1.15cqw]" />
      </div>
      <LedgerRows rows={rows} max={6} flash={flash} size="tablet" />
    </div>
  );
}

function PhoneScreen({ rows, flash, onAdd }) {
  const total = rows.reduce((sum, e) => sum + e.amount, 0);
  return (
    <div className="flex h-full flex-col px-[0.9cqw] pb-[0.9cqw] pt-[2.1cqw]">
      <span className="absolute left-1/2 top-[0.6cqw] h-[0.85cqw] w-[4cqw] -translate-x-1/2 rounded-full bg-black" aria-hidden="true" />
      <p className="truncate text-[0.95cqw] font-semibold leading-tight tracking-tight text-white">Goa Trip 2026</p>
      <p className="text-[0.58cqw] text-white/40">Trip · {MEMBERS} members</p>
      <Stat label="Group total" value={rupees(total)} className="my-[0.9cqw] rounded-[0.6cqw] border border-white/[0.06] bg-white/[0.03] p-[0.75cqw]" labelClass="text-[0.5cqw]" valueClass="mt-[0.2cqw] text-[1.3cqw]" />
      <LedgerRows rows={rows} max={5} flash={flash} size="mobile" />
      <button
        type="button"
        onClick={onAdd}
        aria-label="Add an expense from the phone"
        className="absolute bottom-[1.1cqw] left-1/2 grid h-[2.9cqw] w-[2.9cqw] -translate-x-1/2 cursor-pointer place-items-center rounded-full bg-cyan-600 text-white transition-colors hover:bg-cyan-500"
      >
        <Plus className="h-[1.4cqw] w-[1.4cqw]" strokeWidth={2.4} aria-hidden="true" />
      </button>
    </div>
  );
}

const withKeys = (list, round) => list.map((e) => ({ ...e, key: `${e.id}-${round}` }));

function SyncStage() {
  const stageRef = useRef(null);
  const inView = useInView(stageRef, { once: true, amount: 0.55 });
  const [rows, setRows] = useState(() => {
    const start = withKeys(START, 0);
    return { tablet: start, laptop: start, mobile: start };
  });
  const [flash, setFlash] = useState({}); // device -> { key, kind: "added" | "synced" }
  const [pulse, setPulse] = useState(null); // { from, n }
  const [busy, setBusy] = useState(false);
  const count = useRef(0);
  const timers = useRef([]);

  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const add = (from) => {
    if (busy) return;
    setBusy(true);
    const i = count.current % QUEUE.length;
    const round = Math.floor(count.current / QUEUE.length);
    count.current += 1;
    const entry = { ...QUEUE[i], key: `${QUEUE[i].id}-${round}` };
    // A new round starts from the two opening bills again.
    const base = (list) => (i === 0 && round > 0 ? withKeys(START, round) : list);
    const land = (device, kind) => {
      setRows((r) => ({ ...r, [device]: [entry, ...base(r[device])] }));
      setFlash((f) => ({ ...f, [device]: { key: entry.key, kind } }));
    };

    land(from, "added");
    setPulse({ from, n: count.current });
    const others = DEVICES.filter((d) => d.id !== from);
    others.forEach((d, k) => later(() => land(d.id, "synced"), 620 + k * 160));
    later(() => {
      setFlash({});
      setBusy(false);
    }, 2600);
  };

  // Show the idea once without being asked.
  const played = useRef(false);
  useEffect(() => {
    if (!inView || played.current) return;
    played.current = true;
    later(() => add("mobile"), 900);
  }, [inView]);

  const lit = (id) => (flash[id] ? "border-cyan-600" : "border-white/15");
  const frame = "border bg-[#0d1014] transition-colors duration-500";
  const screen = "relative overflow-hidden bg-[#07090b]";
  const fromX = pulse ? DEVICES.find((d) => d.id === pulse.from).x : 0;

  return (
    <div ref={stageRef} className="@container">
      <div className="relative h-[51cqw]">
        {/* status */}
        <p className="absolute right-0 top-0 inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-white/70" aria-live="polite">
          <span className={`h-1.5 w-1.5 rounded-full bg-cyan-500 ${busy ? "animate-pulse" : ""}`} />
          {busy ? "Syncing" : "All 3 screens in sync"}
        </p>

        {/* desktop */}
        <div className="absolute left-[21cqw] top-[3cqw] w-[58cqw]">
          <div className={`rounded-[1.3cqw] p-[0.7cqw] ${frame} ${lit("laptop")}`}>
            <div className={`h-[34.5cqw] rounded-[0.7cqw] ${screen}`}>
              <LaptopScreen rows={rows.laptop} flash={flash.laptop} onAdd={() => add("laptop")} />
            </div>
          </div>
          <div className="relative -mx-[4.5cqw] h-[1.3cqw] rounded-b-[1.3cqw] rounded-t-[0.2cqw] bg-[#23272e]" aria-hidden="true">
            <span className="absolute left-1/2 top-0 h-[0.35cqw] w-[8cqw] -translate-x-1/2 rounded-b-[0.5cqw] bg-black/50" />
          </div>
        </div>

        {/* tablet */}
        <div className={`absolute left-[3cqw] top-[11cqw] z-10 w-[27cqw] rounded-[1.6cqw] p-[0.75cqw] ${frame} ${lit("tablet")}`}>
          <div className={`h-[35cqw] rounded-[1cqw] ${screen}`}>
            <TabletScreen rows={rows.tablet} flash={flash.tablet} onAdd={() => add("tablet")} />
          </div>
        </div>

        {/* phone */}
        <div className={`absolute left-[77cqw] top-[15cqw] z-10 w-[15.5cqw] rounded-[2.1cqw] p-[0.55cqw] ${frame} ${lit("mobile")}`}>
          <div className={`h-[32cqw] rounded-[1.6cqw] ${screen}`}>
            <PhoneScreen rows={rows.mobile} flash={flash.mobile} onAdd={() => add("mobile")} />
          </div>
        </div>

        {/* the rail the sync pulse runs along */}
        <div className="pointer-events-none absolute inset-x-[4cqw] top-[49.6cqw] h-px bg-white/15" aria-hidden="true" />
        {DEVICES.map((d) => (
          <span
            key={d.id}
            className={`pointer-events-none absolute top-[49.6cqw] h-[0.7cqw] w-[0.7cqw] -translate-x-1/2 -translate-y-1/2 rounded-full border transition-colors duration-500 ${
              flash[d.id] ? "border-cyan-600 bg-cyan-600" : "border-white/30 bg-[#030303]"
            }`}
            style={{ left: `${d.x}cqw` }}
            aria-hidden="true"
          />
        ))}
        {pulse &&
          DEVICES.filter((d) => d.id !== pulse.from).map((d, k) => (
            <motion.span
              key={`${pulse.n}-${d.id}`}
              className="pointer-events-none absolute top-[49.6cqw] h-[0.55cqw] w-[2.4cqw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500"
              initial={{ left: `${fromX}cqw`, opacity: 0 }}
              animate={{ left: `${d.x}cqw`, opacity: [0, 1, 1, 0] }}
              transition={{ duration: 0.5, delay: 0.12 + k * 0.16, ease: "easeInOut" }}
              aria-hidden="true"
            />
          ))}
      </div>

      {/* one cell under each device */}
      <div className="mt-8 grid grid-cols-3 gap-5">
        {DEVICES.map((d) => (
          <div key={d.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan-400/80">{d.name}</p>
            <p className="mt-3 min-h-[4.5em] text-sm leading-relaxed text-white/55">{d.blurb}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => add(d.id)}
                disabled={busy}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-black transition-transform duration-200 hover:scale-[1.03] disabled:cursor-default disabled:opacity-50 disabled:hover:scale-100"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" /> Add a bill here
              </button>
              <Link
                href={`/demo/${d.id}`}
                aria-label={`Open the ${d.name} live demo`}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 px-4 py-2 text-[13px] font-semibold text-white/80 transition-colors hover:border-white/30 hover:text-white"
              >
                Live demo <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function MobileShowcase() {
  const reduced = useReducedMotion();
  const trackRef = useRef(null);
  const [index, setIndex] = useState(0);

  const goTo = (i) => {
    const track = trackRef.current;
    if (!track) return;
    const next = Math.max(0, Math.min(SLIDES.length - 1, i));
    track.scrollTo({ left: next * track.clientWidth, behavior: reduced ? "instant" : "smooth" });
  };

  const onScroll = (e) => {
    const t = e.currentTarget;
    const i = Math.round(t.scrollLeft / t.clientWidth);
    setIndex((cur) => (cur === i ? cur : i));
  };

  const arrow = "grid h-11 w-11 place-items-center border border-white/15 bg-white/[0.04] text-white transition-colors hover:border-cyan-400/50 hover:bg-white/[0.09] disabled:pointer-events-none disabled:opacity-30";

  return (
    <div className="relative px-5 py-16 sm:px-10 sm:py-20 lg:hidden">
      <SectionHeading eyebrow="Made for every screen" title="Your split," secondary="wherever you are." description="Three focused experiences. One continuously synced group ledger." />

      <div className="mx-auto mt-10 max-w-2xl" role="region" aria-roledescription="carousel" aria-label="Device experiences">
        {/* slides: swipe or use the buttons */}
        <div
          ref={trackRef}
          onScroll={onScroll}
          className="flex snap-x snap-mandatory items-start overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {SLIDES.map((slide, i) => (
            <article
              key={slide.id}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${SLIDES.length}`}
              className="w-full min-w-0 shrink-0 snap-center border border-white/10 bg-[#07090b]"
            >
              <div className="relative aspect-[16/10] bg-black/70">
                <div className="pointer-events-none absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400/15 blur-[70px]" />
                <Image
                  src={slide.imageSrc}
                  alt={`${slide.title} device preview`}
                  width={1672}
                  height={941}
                  sizes="(max-width: 672px) 100vw, 640px"
                  loading="lazy"
                  decoding="async"
                  className="relative h-full w-full object-contain"
                  draggable={false}
                />
              </div>
              <div className="p-5 sm:p-6">
                <div className="flex items-center gap-3 text-[11px] tracking-[0.12em] text-white/45">
                  <span className="font-serif-premium text-base tracking-normal text-cyan-300/80">0{i + 1}</span>
                  <span className="h-px w-8 bg-white/20" />
                  <span className="uppercase">{slide.tag}</span>
                </div>
                <h3 className="font-serif-premium mt-4 text-2xl font-normal leading-tight text-white sm:text-3xl">{slide.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-white/55">{slide.desc}</p>
                <ul className="mt-5 space-y-2.5">
                  {slide.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-white/70">
                      <CheckCircle2 className="mt-0.5 h-[18px] w-[18px] shrink-0 text-cyan-400" strokeWidth={1.8} />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={`/demo/${slide.id}`}
                  aria-label={`View the ${slide.title} live demo`}
                  className="mt-6 inline-flex items-center gap-2 border border-white/15 bg-white/[0.05] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/[0.09]"
                >
                  View Live Demo
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>

        {/* controls */}
        <div className="mt-5 flex items-center justify-between">
          <button type="button" onClick={() => goTo(index - 1)} disabled={index === 0} aria-label="Previous slide" className={arrow}>
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2" aria-hidden="true">
            {SLIDES.map((slide, i) => (
              <span key={slide.id} className={`h-1 transition-all duration-300 ${i === index ? "w-8 bg-cyan-400" : "w-4 bg-white/20"}`} />
            ))}
          </div>
          <button type="button" onClick={() => goTo(index + 1)} disabled={index === SLIDES.length - 1} aria-label="Next slide" className={arrow}>
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DeviceSlideShowcase() {
  return (
    <section id="device-slide-showcase" className="relative z-20 bg-[#030303] text-white">
      <div className="relative mx-auto hidden max-w-7xl px-8 py-28 lg:block">
        <SectionHeading eyebrow="Made for every screen" title="Your split," secondary="wherever you are." description="Add a bill on one screen and it is on the other two before you put the phone down." />
        <SyncStage />
      </div>

      {/* Phones and tablets: a swipeable carousel. */}
      <MobileShowcase />
    </section>
  );
}
