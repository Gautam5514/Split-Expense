"use client";

import { motion } from "framer-motion";
import {
  Camera, CloudOff, Coins, Link2, Plane, MessageSquareText, UsersRound, Wallet,
} from "lucide-react";
import { PlayStoreButton } from "@/components/PlayStoreLink";

/* Home-page travel positioning. Every card maps to a shipped feature:
   multi-currency with live rates, offline add (Android), invite links,
   receipt scanner, exact/%/share splits, Autopilot, minimum-transfer settle-up. */

const PERKS = [
  { icon: Coins, title: "Any currency, live rates", text: "Paid in euros, owed in rupees. SplitEase looks up today's exchange rate and keeps the original amount on record." },
  { icon: CloudOff, title: "Works with no signal", text: "Add expenses on a mountain road or a flight. They sync on their own when you're back online (Android)." },
  { icon: Link2, title: "One link to bring everyone in", text: "Share one invite link. Friends join from the web or the app, no long setup before the trip starts." },
  { icon: Camera, title: "Scan the restaurant bill", text: "Snap the receipt and get an itemised expense. Each dish goes to the people who actually ate it." },
  { icon: UsersRound, title: "Splits that match real trips", text: "Equal, percentage, shares or exact amounts. The one who skipped the boat ride doesn't pay for it." },
  { icon: MessageSquareText, title: "Just type it", text: "Write “taxi 840, skip Rahul” and Autopilot drafts it. Nothing changes until you approve." },
  { icon: Wallet, title: "Fewest payments at the end", text: "Ten people, forty bills, a few transfers. Settle with one-tap UPI, confirmed by the person being paid." },
];

export default function TravelSection() {
  return (
    <section className="bg-[#030303] px-3 py-16 sm:px-5 sm:py-24" aria-labelledby="travel-home-title">
      <div
        className="relative mx-auto max-w-7xl overflow-hidden rounded-[28px] px-5 py-14 ring-1 ring-inset ring-white/[0.08] sm:rounded-[36px] sm:px-10 sm:py-20"
        style={{
          background:
            "radial-gradient(55% 40% at 15% 10%, rgba(251,191,36,0.14) 0%, transparent 70%), radial-gradient(50% 40% at 100% 100%, rgba(34,211,238,0.14) 0%, transparent 70%), linear-gradient(180deg, #0A0D11 0%, #0B1216 55%, #0A0C10 100%)",
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="mx-auto max-w-3xl text-center"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-amber-200">
            <Plane className="size-3.5" aria-hidden="true" /> Built for travel
          </span>
          <h2
            id="travel-home-title"
            className="font-serif-premium mt-5 text-4xl font-normal leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl"
          >
            The best way to split a trip.
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-lg">
            Goa with college friends, Europe with family, a Manali road trip. Keep every bill in one place and
            go home with no awkward “who owes what” texts.
          </p>
        </motion.div>

        <div className="mt-12 grid gap-4 sm:mt-16 sm:grid-cols-2 lg:grid-cols-3">
          {PERKS.map((perk, i) => (
            <motion.div
              key={perk.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.55, delay: (i % 3) * 0.08, ease: "easeOut" }}
              className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-sm sm:p-6"
            >
              <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 text-amber-200">
                <perk.icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-semibold text-white">{perk.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/60">{perk.text}</p>
            </motion.div>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
          <a
            href="/register"
            className="landing-indigo-button rounded-full bg-white px-8 py-3.5 text-sm font-bold text-black shadow-[0_4px_25px_rgba(255,255,255,0.18)] transition-all hover:scale-105 active:scale-95 sm:text-base"
          >
            Start your trip group free
          </a>
          <PlayStoreButton />
        </div>
      </div>
    </section>
  );
}
