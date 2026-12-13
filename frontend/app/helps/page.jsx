"use client";

import { useState, useMemo } from "react";
import {
  HelpCircle, Search, ChevronDown, ChevronUp,
  Rocket, Users, SplitSquareHorizontal, Wallet,
  Settings, Headphones, Mail, BookOpen
} from "lucide-react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import useLandingLight from "@/lib/useLandingLight";
import { HELP_TONES, HELP_TONE_ORDER, HERO_GLOW } from "@/components/help/helpTones";

const FAQ_SECTIONS = [
  {
    id: "getting-started",
    icon: <Rocket size={16} />,
    title: "Getting Started",
    questions: [
      {
        q: "How do I create a group?",
        a: "Click 'Create Group' on the dashboard. You will be prompted to enter a group name and choose a default currency. Once created, you can start adding members.",
      },
      {
        q: "How do I invite members?",
        a: "Open any group and click 'Add Members'. You can search by name or email for registered users, or enter any email address to send an invitation link. Non-registered users will receive an email with a join link.",
      },
      {
        q: "How do I join a group via invite link?",
        a: "Click the invite link you received. If you're already signed in, you'll be added to the group instantly. If not, you'll be prompted to sign in or register - your invite is remembered and applied after you authenticate.",
      },
    ],
  },
  {
    id: "managing-groups",
    icon: <Users size={16} />,
    title: "Managing Groups",
    questions: [
      {
        q: "How do I add expenses to a group?",
        a: "Inside a group, click the '+ Add Expense' button. Fill in the description, amount, who paid, and the split method (equal, ratio, or exact). The balances update instantly for all members.",
      },
      {
        q: "Can I remove a member from a group?",
        a: "Yes. As the group creator, open the group's Members section and click the remove icon next to any member. Members with pending balances will need to settle first.",
      },
      {
        q: "How do I mark a trip as completed?",
        a: "On the dashboard, click 'Mark as Completed' on any active group card. Completed trips move to the Completed tab and are locked from further edits.",
      },
    ],
  },
  {
    id: "splitting",
    icon: <SplitSquareHorizontal size={16} />,
    title: "Splitting Expenses",
    questions: [
      {
        q: "What split methods are available?",
        a: "SplitEase supports three methods: Equal Split (divided evenly among all members), Ratio Split (split by custom percentages that add up to 100%), and Exact Amounts (you manually enter what each person owes).",
      },
      {
        q: "What does 'Exact Split' mean?",
        a: "Exact Split lets you specify the precise amount each member owes for an expense. This is useful when people ordered different items and owe different amounts.",
      },
    ],
  },
  {
    id: "balances",
    icon: <Wallet size={16} />,
    title: "Balances & Settlements",
    questions: [
      {
        q: "How are balances calculated?",
        a: "SplitEase sums up all expenses in a group and calculates the net amount each person paid versus their share. A positive balance means others owe you; a negative balance means you owe others.",
      },
      {
        q: "What are Smart Settlements?",
        a: "Smart Settlements minimize the number of transactions needed to settle all debts. Instead of everyone paying everyone else, SplitEase finds the optimal set of transfers to clear all balances.",
      },
      {
        q: "How do I record a payment?",
        a: "In the Settlements section of a group, click 'Record Payment' next to a debt. Enter the amount paid and confirm. The balances update immediately for all group members.",
      },
    ],
  },
  {
    id: "account",
    icon: <Settings size={16} />,
    title: "Account & Settings",
    questions: [
      {
        q: "How do I change my currency?",
        a: "Go to Settings → System Preferences → Default Currency. Select your preferred currency from the dropdown. This affects how amounts are displayed across your dashboard.",
      },
      {
        q: "How do I delete my account?",
        a: "Go to Settings → Account Safety → Delete Account Permanently. You'll be asked to type DELETE to confirm. This will remove all your data including groups you created, expenses, messages, and your profile.",
      },
    ],
  },
];

export default function HelpPage() {
  const [query, setQuery]       = useState("");
  const [openItem, setOpenItem] = useState({ section: "getting-started", index: 0 });
  const landingLight = useLandingLight();

  const toggle = (sectionId, index) => {
    const isSame = openItem?.section === sectionId && openItem?.index === index;
    setOpenItem(isSame ? null : { section: sectionId, index });
  };

  // Filter sections/questions by search query
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return FAQ_SECTIONS;
    return FAQ_SECTIONS.map((section) => ({
      ...section,
      questions: section.questions.filter(
        (item) => item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q)
      ),
    })).filter((s) => s.questions.length > 0);
  }, [query]);

  const toneFor = (id) => {
    const i = FAQ_SECTIONS.findIndex((s) => s.id === id);
    return HELP_TONES[HELP_TONE_ORDER[(i < 0 ? 0 : i) % HELP_TONE_ORDER.length]];
  };

  return (
    // Logged-out (white look): clear the fixed marketing navbar; logged-in pages
    // already get top padding from MainWrapper.
    <div className={`${landingLight ? "dark theme-scope help-page pt-28 " : "pt-8 "}min-h-screen bg-background pb-28 sm:pb-20 px-3 sm:px-4`}>
      <div className="max-w-2xl mx-auto space-y-5">

        {/* Header */}
        <div className="help-hero relative overflow-hidden rounded-3xl border border-indigo-500/15 bg-card px-6 py-9 text-center shadow-sm dark:border-indigo-400/15">
          <div aria-hidden="true" className="help-glow pointer-events-none absolute inset-0" style={HERO_GLOW} />
          <div className="relative">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 ring-1 ring-indigo-500/25 dark:bg-indigo-400/10 dark:text-indigo-300 dark:ring-indigo-400/30">
              <HelpCircle size={26} />
            </div>
            <h1 className="help-title text-3xl font-extrabold tracking-tight text-foreground">
              How can we{" "}
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-indigo-300 dark:to-violet-300">help?</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">Find answers to common questions</p>

            {/* Search */}
            <div className="relative mx-auto mt-6 max-w-md">
              <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-indigo-500 dark:text-indigo-300" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search for help topics..."
                className="w-full rounded-full border border-border bg-background py-3 pl-10 pr-4 text-sm pointer-coarse:text-base text-foreground shadow-sm placeholder:text-muted-foreground transition focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 dark:focus:border-indigo-400"
              />
            </div>

            {/* Topic chips */}
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {FAQ_SECTIONS.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className={`tap-area inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-transform hover:-translate-y-0.5 help-chip ${toneFor(section.id).chip}`}
                >
                  {section.icon}
                  {section.title}
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* FAQ Sections */}
        {filtered.length === 0 ? (
          <div className="lp-card bg-card border border-border rounded-3xl p-10 text-center shadow-sm">
            <HelpCircle size={32} className="mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-sm font-semibold text-foreground mb-1">No results found</p>
            <p className="text-xs text-muted-foreground">Try different keywords or browse sections below.</p>
          </div>
        ) : (
          filtered.map((section) => {
            const tone = toneFor(section.id);
            return (
              <div
                id={section.id}
                key={section.id}
                className="lp-card scroll-mt-28 bg-card border border-border rounded-3xl shadow-sm overflow-hidden"
              >
                {/* Section header */}
                <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-xl ring-1 help-chip ${tone.chip}`}>{section.icon}</span>
                  <h2 className="text-sm font-bold text-foreground">{section.title}</h2>
                  <span className="ml-auto rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">{section.questions.length}</span>
                </div>

                {/* Questions */}
                <div className="divide-y divide-border">
                  {section.questions.map((item, idx) => {
                    const isOpen = openItem?.section === section.id && openItem?.index === idx;
                    return (
                      <div key={idx} className={`relative transition-colors ${isOpen ? `help-open ${tone.soft}` : ""}`}>
                        <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 transition-opacity help-bar ${tone.bar} ${isOpen ? "opacity-100" : "opacity-0"}`} />
                        <button
                          type="button"
                          onClick={() => toggle(section.id, idx)}
                          aria-expanded={isOpen}
                          className="w-full flex items-center justify-between px-5 py-4 text-left text-sm font-medium text-foreground hover:bg-muted/60 transition cursor-pointer"
                        >
                          <span>{item.q}</span>
                          {isOpen
                            ? <ChevronUp size={16} className="text-muted-foreground shrink-0 ml-3" />
                            : <ChevronDown size={16} className="text-muted-foreground shrink-0 ml-3" />
                          }
                        </button>

                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2, ease: "easeInOut" }}
                              className="overflow-hidden"
                            >
                              <p className="px-5 pb-4 text-sm text-muted-foreground leading-relaxed">
                                {item.a}
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}

        {/* Still need help CTA: exact colours, never flipped */}
        <div className="help-cta landing-keep-dark relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 p-8 flex flex-col items-center text-center gap-3 shadow-[0_24px_60px_-28px_rgba(79,70,229,0.7)]">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div className="relative w-12 h-12 rounded-2xl bg-white/15 ring-1 ring-white/25 flex items-center justify-center">
            <Headphones size={22} className="text-white" />
          </div>
          <div className="relative">
            <p className="text-lg font-extrabold text-white">Still need help?</p>
            <p className="text-sm text-indigo-100 mt-0.5">Our support team is ready to assist you.</p>
          </div>

          <div className="relative flex gap-2.5 flex-wrap justify-center mt-1">
            <a
              href="mailto:support@splitease.app"
              className="help-cta-btn flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white text-indigo-700 text-sm font-bold shadow-sm transition-transform hover:-translate-y-0.5 cursor-pointer"
            >
              <Mail size={14} />
              Email Support
            </a>
            <Link
              href="/ai"
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-white/30 text-white text-sm font-semibold hover:bg-white/10 transition cursor-pointer"
            >
              <BookOpen size={14} />
              View Documentation
            </Link>
          </div>

          <p className="relative text-xs text-indigo-100/80 mt-1">support@splitease.app</p>
        </div>

      </div>
    </div>
  );
}
