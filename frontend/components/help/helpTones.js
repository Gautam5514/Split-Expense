// Per-topic colours for the help pages. Each tone works in the light and dark
// app themes; on the white marketing look the dark values are what get flipped.
export const HELP_TONES = {
  indigo: {
    chip: "bg-indigo-500/10 text-indigo-600 ring-indigo-500/20 dark:bg-indigo-400/10 dark:text-indigo-300 dark:ring-indigo-400/25",
    bar: "bg-indigo-500 dark:bg-indigo-400",
    soft: "bg-indigo-500/[0.04] dark:bg-indigo-400/[0.06]",
  },
  violet: {
    chip: "bg-violet-500/10 text-violet-600 ring-violet-500/20 dark:bg-violet-400/10 dark:text-violet-300 dark:ring-violet-400/25",
    bar: "bg-violet-500 dark:bg-violet-400",
    soft: "bg-violet-500/[0.04] dark:bg-violet-400/[0.06]",
  },
  emerald: {
    chip: "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/25",
    bar: "bg-emerald-500 dark:bg-emerald-400",
    soft: "bg-emerald-500/[0.04] dark:bg-emerald-400/[0.06]",
  },
  amber: {
    chip: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/25",
    bar: "bg-amber-500 dark:bg-amber-400",
    soft: "bg-amber-500/[0.05] dark:bg-amber-400/[0.06]",
  },
  rose: {
    chip: "bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:bg-rose-400/10 dark:text-rose-300 dark:ring-rose-400/25",
    bar: "bg-rose-500 dark:bg-rose-400",
    soft: "bg-rose-500/[0.04] dark:bg-rose-400/[0.06]",
  },
};

export const HELP_TONE_ORDER = ["indigo", "violet", "emerald", "amber", "rose"];

// Soft indigo + violet glow used behind the help/download heroes.
export const HERO_GLOW = {
  background:
    "radial-gradient(60% 80% at 0% 0%, rgba(99,102,241,0.16), transparent 60%), radial-gradient(50% 70% at 100% 100%, rgba(139,92,246,0.12), transparent 60%)",
};
