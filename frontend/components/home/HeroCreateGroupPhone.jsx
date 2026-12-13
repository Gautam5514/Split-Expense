"use client";

// Android phone that plays the app's real 3-step "create group" flow
// (same steps and copy as splitApp/app/create-group.jsx). It auto-advances
// until the visitor taps something, then hands control to them.
// Written in REAL colours: the hero around it is `landing-keep-dark`.

import { useEffect, useState } from "react";
import {
  Plane, Home, Briefcase, Sparkles, ChevronRight, ChevronLeft, Camera, Search,
  CalendarDays, Wallet, Receipt, Link2, Check, Palmtree, Sun, Mountain,
} from "lucide-react";

const TYPES = [
  { key: "trip", label: "Trip", tagline: "Budget, dates and split-as-you-go", accent: ["#3B82F6", "#4338CA"], icon: Plane, name: "Goa Trip" },
  { key: "roommate", label: "Roommates", tagline: "Rent, bills, groceries - month after month", accent: ["#F97316", "#C2410C"], icon: Home, name: "Flat 302" },
  { key: "business", label: "Business", tagline: "Partners, receipts and clean reports", accent: ["#0D9488", "#134E4A"], icon: Briefcase, name: "Delhi Client Visit" },
  { key: "general", label: "Other", tagline: "Anything else you share", accent: ["#C026D3", "#6B21A8"], icon: Sparkles, name: "Office Lunch" },
];

const PEOPLE = [
  { id: "P", name: "Priya Sharma", sub: "In 2 of your groups", color: "#be185d" },
  { id: "A", name: "Alex Fernandes", sub: "alex@gmail.com", color: "#c2410c" },
  { id: "L", name: "Lily Thomas", sub: "In Flat 302", color: "#0f766e" },
  { id: "S", name: "Sam Kapoor", sub: "+91 98xxx 41207", color: "#4338ca" },
];

const STEPS = [
  ["Pick a type", "Trip, flatmates, work or anything else"],
  ["Name it, add people", "From your contacts or by email"],
  ["Set it up", "Dates, budget, currency, split"],
  ["Done", "Share the link, add the first bill"],
];

function TypeTile({ type, size = 44, radius = 13, iconSize = 20 }) {
  const Icon = type.icon;
  return (
    <span
      className="flex shrink-0 items-center justify-center text-white"
      style={{ width: size, height: size, borderRadius: radius, background: `linear-gradient(135deg, ${type.accent[0]}, ${type.accent[1]})` }}
    >
      <Icon size={iconSize} strokeWidth={2.1} />
    </span>
  );
}

function Toggle({ on }) {
  return (
    <span className={`relative h-6 w-10 shrink-0 rounded-full ${on ? "bg-[#2b2870]" : "bg-[#d9d9e3]"}`}>
      <span className={`absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow ${on ? "right-[3px]" : "left-[3px]"}`} />
    </span>
  );
}

export default function HeroCreateGroupPhone() {
  const [step, setStep] = useState(0);
  const [typeKey, setTypeKey] = useState("trip");
  const [picked, setPicked] = useState({ P: true, A: true, L: true });
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto) return undefined;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const id = setInterval(() => setStep((s) => (s + 1) % 4), 2600);
    return () => clearInterval(id);
  }, [auto]);

  const take = (fn) => { setAuto(false); fn(); };
  const type = TYPES.find((t) => t.key === typeKey);
  const chosen = PEOPLE.filter((p) => picked[p.id]);
  const n = chosen.length;
  const title = step === 0 ? "New Group" : step === 1 ? "Name & people" : "Settings";

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-7">
      {/* Android phone */}
      <div
        className="relative h-[664px] w-[322px] shrink-0 rounded-[40px] p-[7px] select-none"
        style={{
          background: "linear-gradient(145deg,#3a3b42,#1a1b20 40%,#2b2c33)",
          boxShadow: "0 50px 90px -40px rgba(20,20,43,0.55), inset 0 0 0 1.5px #4a4b54, inset 0 0 0 3px #15161a",
        }}
      >
        <span className="absolute -right-[3px] top-[132px] h-[58px] w-1 rounded-r-[3px] bg-gradient-to-r from-[#2a2b31] to-[#4a4b54]" />
        <span className="absolute -right-[3px] top-[214px] h-[96px] w-1 rounded-r-[3px] bg-gradient-to-r from-[#2a2b31] to-[#4a4b54]" />

        <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[33px] bg-[#fafafa] text-[#14142b] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.6)]">
          <span
            className="absolute left-1/2 top-[11px] z-10 h-[13px] w-[13px] -translate-x-1/2 rounded-full"
            style={{ background: "radial-gradient(circle at 35% 35%,#2c3140,#05060a 70%)", boxShadow: "0 0 0 2px #0d0e12" }}
          />
          {/* Status bar */}
          <div className="flex h-9 shrink-0 items-center justify-between px-[22px] text-[12.5px] font-medium text-[#1f1f24]">
            12:30
            <span className="flex items-center gap-[5px]">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 13.5 1 6a10 10 0 0 1 14 0z" fill="#1f1f24" /></svg>
              <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M15 2v13H2z" fill="#1f1f24" /></svg>
              <span className="flex items-center gap-[3px] text-[11.5px]">
                86%
                <span className="flex h-[14px] w-2 items-end rounded-[2px] border-[1.5px] border-[#1f1f24] p-px">
                  <span className="block h-4/5 w-full rounded-[0.5px] bg-[#1f1f24]" />
                </span>
              </span>
            </span>
          </div>

          {step !== 3 && (
            <div className="flex shrink-0 items-center gap-2.5 px-4 pb-2.5 pt-1.5">
              <button
                type="button"
                onClick={() => take(() => setStep((s) => Math.max(0, s - 1)))}
                aria-label="Back"
                className="flex h-[34px] w-[34px] items-center justify-center rounded-full border border-[#e8e8ef] bg-white"
              >
                <ChevronLeft size={16} />
              </button>
              <div>
                <p className="text-base font-bold leading-tight">{title}</p>
                <p className="text-[11px] text-[#77778c]">Step {step + 1} of 3</p>
              </div>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-hidden px-4 pt-1">
            {step === 0 && (
              <>
                <p className="mb-3 text-[13px] text-[#55556b]">What&apos;s this group for?</p>
                <div className="flex flex-col gap-2">
                  {TYPES.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => take(() => { setTypeKey(t.key); setStep(1); })}
                      className="flex w-full items-center gap-3 rounded-[14px] border border-[#e8e8ef] bg-white p-3 text-left transition hover:border-[#c9c8e6]"
                    >
                      <TypeTile type={t} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14.5px] font-bold">{t.label}</span>
                        <span className="mt-0.5 block text-[11.5px] leading-snug text-[#77778c]">{t.tagline}</span>
                      </span>
                      <ChevronRight size={16} className="text-[#a3a3b5]" />
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <div className="flex items-center gap-3">
                  <span className="relative">
                    <TypeTile type={type} size={64} radius={20} iconSize={28} />
                    <span className="absolute -bottom-[3px] -right-[3px] flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 border-[#fafafa] bg-[#14142b] text-white">
                      <Camera size={11} />
                    </span>
                  </span>
                  <div className="flex h-11 flex-1 items-center gap-2 rounded-full border-[1.5px] border-[#14142b] bg-white px-3.5 text-sm font-semibold">
                    <Sparkles size={15} className="text-[#a3a3b5]" />
                    <span className="truncate">{type.name}</span>
                    <span className="-ml-1 h-[18px] w-[1.5px] animate-pulse bg-[#2b2870]" />
                  </div>
                </div>
                <div className="mt-3 flex gap-2">
                  {[Palmtree, Plane, Sun, Mountain].map((I, i) => (
                    <span
                      key={i}
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border ${i === 0 ? "border-[#14142b] bg-[#14142b] text-white" : "border-[#e8e8ef] bg-white text-[#77778c]"}`}
                    >
                      <I size={17} />
                    </span>
                  ))}
                  <span className="flex h-10 items-center rounded-xl border border-[#e8e8ef] bg-white px-3.5 text-[12.5px] font-semibold">More</span>
                </div>
                <p className="mb-2 mt-3.5 text-sm font-bold">Add people</p>
                <div className="flex h-10 items-center gap-2 rounded-full border border-[#e8e8ef] bg-white px-3.5 text-[13px] text-[#a3a3b5]">
                  <Search size={15} /> Name, email or phone
                </div>
                <div className="mt-2 flex flex-col">
                  {PEOPLE.map((p) => {
                    const on = !!picked[p.id];
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => take(() => setPicked((cur) => ({ ...cur, [p.id]: !cur[p.id] })))}
                        className="flex items-center gap-2.5 border-b border-[#f0f0f4] px-0.5 py-1.5 text-left"
                      >
                        <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: p.color }}>{p.id}</span>
                        <span className="flex-1">
                          <span className="block text-[13.5px] font-semibold">{p.name}</span>
                          <span className="block text-[11px] text-[#8a8a9c]">{p.sub}</span>
                        </span>
                        <span className={`flex h-[26px] w-[26px] items-center justify-center rounded-full text-[13px] font-bold ${on ? "bg-[#14142b] text-white" : "border border-[#d9d9e3] text-[#77778c]"}`}>
                          {on ? <Check size={13} strokeWidth={3} /> : "+"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <p className="mb-2.5 text-xs text-[#77778c]">All optional. You can also set these later in Group settings.</p>
                <div className="rounded-[14px] border border-[#e8e8ef] bg-white p-3">
                  <p className="flex items-center gap-1.5 text-[12.5px] font-bold"><CalendarDays size={13} className="text-[#2b2870]" />Dates</p>
                  <div className="mt-2 flex gap-2 text-[13px] font-semibold">
                    <span className="flex-1 rounded-[10px] bg-[#f4f4f8] px-2.5 py-2">12 Mar</span>
                    <span className="flex-1 rounded-[10px] bg-[#f4f4f8] px-2.5 py-2">16 Mar</span>
                  </div>
                  <p className="mt-3 flex items-center gap-1.5 text-[12.5px] font-bold"><Wallet size={13} className="text-[#2b2870]" />Budget</p>
                  <div className="mt-2 rounded-[10px] bg-[#f4f4f8] px-2.5 py-2 text-[13px] font-semibold">₹40,000</div>
                </div>
                <div className="mt-2 rounded-[14px] border border-[#e8e8ef] bg-white text-[13px]">
                  <div className="flex justify-between border-b border-[#f0f0f4] px-3 py-[11px]"><span className="text-[#55556b]">Settle in</span><b>INR ₹</b></div>
                  <div className="flex justify-between px-3 py-[11px]"><span className="text-[#55556b]">Split</span><b>Equally</b></div>
                </div>
                <div className="mt-2 rounded-[14px] border border-[#e8e8ef] bg-white">
                  <div className="flex items-center gap-2.5 border-b border-[#f0f0f4] px-3 py-2.5">
                    <span className="flex-1">
                      <span className="block text-[12.5px] font-bold">Receipt required</span>
                      <span className="block text-[10.5px] text-[#8a8a9c]">Every expense must have a bill photo</span>
                    </span>
                    <Toggle on={false} />
                  </div>
                  <div className="flex items-center gap-2.5 px-3 py-2.5">
                    <span className="flex-1">
                      <span className="block text-[12.5px] font-bold">Approve people who join by link</span>
                      <span className="block text-[10.5px] text-[#8a8a9c]">Link joins wait for your OK</span>
                    </span>
                    <Toggle on />
                  </div>
                </div>
              </>
            )}

            {step === 3 && (
              <div className="flex flex-col items-center pt-8 text-center">
                <span className="relative">
                  <TypeTile type={type} size={56} radius={18} iconSize={24} />
                  <span className="absolute -bottom-1.5 -right-1.5 flex h-[26px] w-[26px] items-center justify-center rounded-full border-[3px] border-[#fafafa] bg-[#0f7a52] text-white">
                    <Check size={13} strokeWidth={3} />
                  </span>
                </span>
                <p className="mt-4 text-xl font-bold">{type.name} is ready</p>
                <p className="mt-1 text-[12.5px] text-[#77778c]">
                  {n ? `You and ${n} friend${n > 1 ? "s" : ""} are in. Start adding bills.` : "Share the link to bring friends in."}
                </p>
                <div className="mt-3.5 flex">
                  {[{ id: "F", color: "#2b2870" }, ...chosen].map((p, i) => (
                    <span
                      key={p.id}
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-white ${i ? "-ml-2 border-2 border-[#fafafa]" : ""}`}
                      style={{ background: p.color }}
                    >
                      {p.id}
                    </span>
                  ))}
                </div>
                <div className="mt-5 flex w-full items-center gap-2.5 rounded-[14px] border border-[#e8e8ef] bg-white p-3 text-left">
                  <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-[#eeedf8] text-[#2b2870]"><Link2 size={16} /></span>
                  <span className="flex-1">
                    <span className="block text-[13px] font-bold">Invite link</span>
                    <span className="block text-[11px] text-[#8a8a9c]">splitease.app/j/goa-k7x2</span>
                  </span>
                  <span className="text-xs font-bold text-[#2b2870]">Share</span>
                </div>
                <div className="mt-2 flex w-full items-center gap-2.5 rounded-[14px] border border-dashed border-[#cfcfe0] p-3 text-left">
                  <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-[#14142b] text-white"><Receipt size={16} /></span>
                  <span className="flex-1">
                    <span className="block text-[13px] font-bold">Add the first expense</span>
                    <span className="block text-[11px] text-[#8a8a9c]">Type it in or scan the bill</span>
                  </span>
                </div>
              </div>
            )}
          </div>

          {(step === 1 || step === 2) && (
            <div className="shrink-0 px-4 pb-6 pt-2.5">
              <button
                type="button"
                onClick={() => take(() => setStep((s) => s + 1))}
                className="h-12 w-full rounded-full bg-[#14142b] text-[15px] font-semibold text-white"
              >
                {step === 1 ? "Next" : n ? `Create & add ${n}` : "Create group"}
              </button>
            </div>
          )}
          {step === 3 && (
            <div className="shrink-0 px-4 pb-6 pt-2.5">
              <button
                type="button"
                onClick={() => take(() => setStep(0))}
                className="h-12 w-full rounded-full border border-[#e0e0ea] bg-white text-sm font-semibold"
              >
                Create another group
              </button>
            </div>
          )}
          <span className="absolute bottom-[7px] left-1/2 h-1 w-[108px] -translate-x-1/2 rounded-full bg-[#1f1f24]/85" />
        </div>
      </div>

      {/* Step list: plain text, the current step is highlighted */}
      <div className="hidden w-[190px] flex-col gap-1.5 lg:flex">
        {STEPS.map(([t, sub], i) => (
          <button
            key={t}
            type="button"
            onClick={() => take(() => setStep(i))}
            className={`flex items-start gap-3 rounded-[10px] px-2.5 py-3 text-left text-[#14142b] transition-opacity duration-300 ${i === step ? "opacity-100" : "opacity-45 hover:opacity-70"}`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold transition-colors duration-300 ${i === step ? "bg-[#2b2870] text-white" : "border-[1.5px] border-[#d6d6e2] bg-white"}`}
            >
              {i + 1}
            </span>
            <span>
              <span className="block text-[15px] font-bold">{t}</span>
              <span className="mt-0.5 block text-[13px] leading-snug text-[#6b6b80]">{sub}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
