"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  HelpCircle,
  Mail,
  Search,
  SplitSquareHorizontal,
  Users,
  Wallet,
} from "lucide-react";
import useLandingLight from "@/lib/useLandingLight";
import { HELP_TONES, HELP_TONE_ORDER, HERO_GLOW } from "@/components/help/helpTones";

const topics = [
  {
    title: "Groups and invites",
    icon: Users,
    questions: [
      {
        q: "How do I create a group?",
        a: "Go to Groups, choose Create Group, add a name, and invite members by email or link.",
      },
      {
        q: "How do invite links work?",
        a: "An invite link opens the join page. If the user is not signed in, SplitEase remembers the invite and applies it after login.",
      },
    ],
  },
  {
    title: "Expenses",
    icon: SplitSquareHorizontal,
    questions: [
      {
        q: "Which split methods are supported?",
        a: "You can split equally, by ratio, or with exact amounts for each person.",
      },
      {
        q: "Can I edit an expense?",
        a: "Open the group, find the expense, and use the available actions for that record.",
      },
    ],
  },
  {
    title: "Balances",
    icon: Wallet,
    questions: [
      {
        q: "How are balances calculated?",
        a: "SplitEase compares what each member paid with what they owe across the group.",
      },
      {
        q: "What are settlements?",
        a: "Settlements show the simplest payments needed to bring everyone back to zero.",
      },
    ],
  },
];

export default function HelpCenterPage() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState("Groups and invites-0");
  const landingLight = useLandingLight();

  const filteredTopics = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return topics;

    return topics
      .map((topic) => ({
        ...topic,
        questions: topic.questions.filter(
          (item) =>
            item.q.toLowerCase().includes(term) ||
            item.a.toLowerCase().includes(term) ||
            topic.title.toLowerCase().includes(term)
        ),
      }))
      .filter((topic) => topic.questions.length > 0);
  }, [query]);

  const questionCount = topics.reduce((n, t) => n + t.questions.length, 0);

  return (
    // Logged-out (white look): clear the fixed marketing navbar; logged-in pages
    // already get top padding from MainWrapper.
    <div className={`${landingLight ? "dark theme-scope help-page pt-28 " : "pt-6 "}min-h-screen bg-background px-4 pb-24 sm:px-6`}>
      <div className="mx-auto max-w-5xl">
        <Link
          href="/login"
          className="tap-area mb-6 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft size={16} />
          Back to login
        </Link>

        {/* Hero */}
        <section className="help-hero relative overflow-hidden rounded-3xl border border-indigo-500/15 bg-card p-6 shadow-sm sm:p-10 dark:border-indigo-400/15">
          <div aria-hidden="true" className="help-glow pointer-events-none absolute inset-0" style={HERO_GLOW} />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 ring-1 ring-indigo-500/25 dark:bg-indigo-400/10 dark:text-indigo-300 dark:ring-indigo-400/30">
                <HelpCircle size={24} />
              </div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-300">
                Support
              </p>
              <h1 className="help-title text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
                How can we{" "}
                <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-indigo-300 dark:to-violet-300">
                  help?
                </span>
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                Find quick answers for groups, invite links, expense splitting, balances, and account support.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {topics.map((topic, i) => {
                  const tone = HELP_TONES[HELP_TONE_ORDER[i % HELP_TONE_ORDER.length]];
                  const Icon = topic.icon;
                  return (
                    <a
                      key={topic.title}
                      href={`#topic-${i}`}
                      className={`tap-area inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-transform hover:-translate-y-0.5 help-chip ${tone.chip}`}
                    >
                      <Icon size={13} />
                      {topic.title}
                    </a>
                  );
                })}
              </div>
            </div>

            <div className="w-full lg:max-w-sm">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-500 dark:text-indigo-300" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search help topics"
                  className="w-full rounded-2xl border border-border bg-background py-3.5 pl-11 pr-4 text-sm pointer-coarse:text-base text-foreground shadow-sm outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 dark:focus:border-indigo-400"
                />
              </div>
              <p className="mt-2 pl-1 text-xs text-muted-foreground">{questionCount} answers across {topics.length} topics</p>
            </div>
          </div>
        </section>

        {/* Topics */}
        <div className="mt-6 grid gap-5">
          {filteredTopics.length === 0 ? (
            <div className="lp-card rounded-3xl border border-border bg-card p-10 text-center shadow-sm">
              <p className="font-semibold text-foreground">No help articles found</p>
              <p className="mt-1 text-sm text-muted-foreground">Try a different keyword or contact support.</p>
            </div>
          ) : (
            filteredTopics.map((topic) => {
              const Icon = topic.icon;
              const index = topics.findIndex((t) => t.title === topic.title);
              const tone = HELP_TONES[HELP_TONE_ORDER[index % HELP_TONE_ORDER.length]];
              return (
                <section id={`topic-${index}`} key={topic.title} className="scroll-mt-28 lp-card overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
                  <div className="flex items-center gap-3 border-b border-border px-5 py-4 sm:px-6">
                    <span className={`flex h-9 w-9 items-center justify-center rounded-xl ring-1 help-chip ${tone.chip}`}>
                      <Icon size={17} />
                    </span>
                    <h2 className="font-bold text-foreground">{topic.title}</h2>
                    <span className="ml-auto rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                      {topic.questions.length}
                    </span>
                  </div>

                  <div className="divide-y divide-border">
                    {topic.questions.map((item, qi) => {
                      const key = `${topic.title}-${qi}`;
                      const isOpen = open === key;
                      return (
                        <div key={item.q} className={`relative transition-colors ${isOpen ? `help-open ${tone.soft}` : ""}`}>
                          <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 transition-opacity help-bar ${tone.bar} ${isOpen ? "opacity-100" : "opacity-0"}`} />
                          <button
                            type="button"
                            onClick={() => setOpen(isOpen ? "" : key)}
                            aria-expanded={isOpen}
                            className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-foreground transition-colors hover:bg-muted/60 sm:px-6"
                          >
                            {item.q}
                            <ChevronDown
                              size={16}
                              className={`shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
                            />
                          </button>
                          {isOpen && (
                            <p className="px-5 pb-5 text-sm leading-6 text-muted-foreground sm:px-6">{item.a}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>

        {/* Contact CTA: exact colours, never flipped */}
        <section className="help-cta landing-keep-dark relative mt-6 overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 p-8 text-center shadow-[0_24px_60px_-28px_rgba(79,70,229,0.7)] sm:p-10">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-violet-300/20 blur-3xl" />
          <h2 className="relative text-xl font-extrabold text-white sm:text-2xl">Still need help?</h2>
          <p className="relative mx-auto mt-2 max-w-xl text-sm leading-6 text-indigo-100">
            Send the support team your account email, group name, and a short description of the issue.
          </p>
          <Link
            href="/contact"
            className="help-cta-btn relative mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-indigo-700 shadow-sm transition-transform hover:-translate-y-0.5"
          >
            <Mail size={16} />
            Contact us
          </Link>
        </section>
      </div>
    </div>
  );
}
