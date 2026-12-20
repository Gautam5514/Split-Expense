"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Plug,
  ShieldCheck,
  MessageSquareText,
  CheckCircle2,
  KeyRound,
} from "lucide-react";
import Footer from "@/components/Footer";
import SmoothScroll from "@/components/SmoothScroll";
import { API_URL } from "@/lib/config";
import toast from "@/lib/toast";

/* The MCP page: one link, pasted into an AI assistant, connects SplitEase.
   Sign-in happens inside the assistant's own OAuth window (the normal
   SplitEase login), so this page itself needs no login or token. */

const MCP_URL = process.env.NEXT_PUBLIC_MCP_URL || `${API_URL}/mcp`;

/* ── Official brand marks (transparent PNGs in /public/mcp) ── */

// `mono` marks are plain white; on the white marketing look they turn dark
// with the page (landing-flip) instead of vanishing on the light tiles.
const makeMark = (src, mono = false) =>
  function Mark({ className = "h-7 w-7" }) {
    return <img src={src} alt="" aria-hidden="true" className={`${mono ? "landing-flip " : ""}object-contain ${className}`} />;
  };
const ClaudeMark = makeMark("/mcp/claude.png");
const ChatGPTMark = makeMark("/mcp/chatgpt.png", true);
const GeminiMark = makeMark("/mcp/gemini.png");
const GrokMark = makeMark("/mcp/grok.svg", true);
function AnyAppMark({ className = "h-7 w-7" }) {
  return (
    <span aria-hidden="true" className={`flex items-center justify-center rounded-lg bg-cyan-400/15 text-cyan-300 ${className}`}>
      <Plug className="h-[58%] w-[58%]" strokeWidth={2.4} />
    </span>
  );
}

/* Setup for MCP apps beyond the big chat assistants. Every one of these
   speaks remote MCP (Streamable HTTP) and runs the same OAuth sign-in, so
   the only difference is where the link goes. */
const json = (obj) => JSON.stringify(obj, null, 2);
const OTHER_CLIENTS = [
  {
    id: "claude-code",
    name: "Claude Code",
    steps: [
      "Run the command below in your terminal.",
      "Start claude, type /mcp, pick splitease and choose Authenticate.",
    ],
    snippet: `claude mcp add --transport http splitease ${MCP_URL}`,
  },
  {
    id: "cursor",
    name: "Cursor",
    steps: [
      "Open Cursor Settings, then Tools & MCP, and click New MCP Server.",
      "Paste the config below into mcp.json and save.",
      "Click Connect next to splitease and sign in.",
    ],
    file: "~/.cursor/mcp.json",
    snippet: json({ mcpServers: { splitease: { url: MCP_URL } } }),
  },
  {
    id: "vscode",
    name: "VS Code",
    steps: [
      "Add the config below to .vscode/mcp.json (or run MCP: Add Server).",
      "Click Start above the server entry and sign in when asked.",
      "Open Copilot Chat in Agent mode and ask away.",
    ],
    file: ".vscode/mcp.json",
    snippet: json({ servers: { splitease: { type: "http", url: MCP_URL } } }),
  },
  {
    id: "windsurf",
    name: "Windsurf",
    steps: [
      "Open Windsurf Settings, then Cascade, and click Manage MCPs.",
      "Choose View raw config and add the entry below.",
      "Refresh the server list and sign in when asked.",
    ],
    file: "~/.codeium/windsurf/mcp_config.json",
    snippet: json({ mcpServers: { splitease: { serverUrl: MCP_URL } } }),
  },
  {
    id: "codex",
    name: "Codex CLI",
    steps: [
      "Run the commands below in your terminal.",
      "The login command opens your browser to sign in to SplitEase.",
    ],
    snippet: `codex mcp add splitease --url ${MCP_URL}\ncodex mcp login splitease`,
  },
  {
    id: "any",
    name: "Any other app",
    steps: [
      "If the app accepts a remote MCP URL, paste the link and sign in when asked.",
      "If it only runs local (stdio) servers, add the bridge config below instead. It needs Node.js.",
    ],
    file: "mcpServers config",
    snippet: json({ mcpServers: { splitease: { command: "npx", args: ["-y", "mcp-remote", MCP_URL] } } }),
  },
];

const ASSISTANTS = [
  {
    id: "claude",
    name: "Claude",
    maker: "Anthropic",
    Mark: ClaudeMark,
    glow: "bg-orange-500/15",
    theme: {
      bg: "linear-gradient(160deg, #2B2724 0%, #1C1A18 100%)",
      border: "rgba(217,119,87,0.35)",
      glow: "rgba(217,119,87,0.22)",
      text: "#F5F1EA",
      muted: "rgba(245,241,234,0.62)",
      accent: "#E8906F",
      btnBg: "#D97757",
      btnText: "#FFFFFF",
      chip: "rgba(217,119,87,0.16)",
      serif: true,
    },
    steps: [
      "Open Claude and go to Settings, then Connectors.",
      "Click Add custom connector.",
      "Name it SplitEase and paste the link you copied above.",
      "Click Add, then Connect, and sign in to SplitEase in the window that opens.",
    ],
    note: "Custom connectors are available on Claude's web and desktop apps.",
    href: "https://claude.ai/settings/connectors",
    cta: "Open Claude connectors",
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    maker: "OpenAI",
    Mark: ChatGPTMark,
    glow: "bg-emerald-500/15",
    theme: {
      bg: "#212121",
      border: "rgba(255,255,255,0.16)",
      glow: "rgba(16,163,127,0.2)",
      text: "#ECECEC",
      muted: "rgba(236,236,236,0.62)",
      accent: "#19C37D",
      btnBg: "#FFFFFF",
      btnText: "#0D0D0D",
      chip: "rgba(255,255,255,0.08)",
    },
    steps: [
      "Open ChatGPT and go to Settings, then Connectors.",
      "Under Advanced, turn on Developer mode.",
      "Click Create, name it SplitEase and paste the link you copied above.",
      "Choose OAuth for authentication, save, then sign in to SplitEase when asked.",
    ],
    note: "Custom connectors need a ChatGPT plan that includes Developer mode.",
    href: "https://chatgpt.com/#settings/Connectors",
    cta: "Open ChatGPT settings",
  },
  {
    id: "gemini",
    name: "Gemini",
    maker: "Google",
    Mark: GeminiMark,
    glow: "bg-blue-500/15",
    theme: {
      bg: "linear-gradient(160deg, #1B1C22 0%, #131314 100%)",
      border: "rgba(130,150,255,0.35)",
      glow: "rgba(110,130,255,0.28)",
      text: "#E8EAED",
      muted: "rgba(232,234,237,0.62)",
      accent: "#8AB4F8",
      btnBg: "linear-gradient(90deg, #4285F4 0%, #9B72CB 60%, #D96570 100%)",
      btnText: "#FFFFFF",
      chip: "rgba(138,180,248,0.14)",
    },
    steps: [
      "Install Gemini CLI if you have not already.",
      "Run the command below in your terminal.",
      "Start gemini and type /mcp to check that splitease is listed.",
      "Follow the sign-in link it shows, then ask your first question.",
    ],
    command: `gemini mcp add --transport http splitease ${MCP_URL}`,
    note: "The Gemini mobile and web apps do not accept custom MCP servers yet. Gemini CLI does.",
    href: "https://github.com/google-gemini/gemini-cli",
    cta: "Get Gemini CLI",
  },
  {
    id: "grok",
    name: "Grok",
    maker: "xAI",
    Mark: GrokMark,
    glow: "bg-white/10",
    theme: {
      bg: "linear-gradient(160deg, #1C1C1C 0%, #0A0A0A 100%)",
      border: "rgba(255,255,255,0.2)",
      glow: "rgba(255,255,255,0.09)",
      text: "#F4F4F4",
      muted: "rgba(244,244,244,0.62)",
      accent: "#E4E4E4",
      btnBg: "#FFFFFF",
      btnText: "#000000",
      chip: "rgba(255,255,255,0.1)",
    },
    steps: [
      "Open grok.com and go to Connectors.",
      "Click New Connector, then choose Custom.",
      "Name it SplitEase and paste the link you copied above.",
      "Save, then sign in to SplitEase in the window that opens.",
    ],
    note: "Custom connectors work in Grok on the web.",
    href: "https://grok.com",
    cta: "Open Grok",
  },
  {
    id: "other",
    name: "Any MCP app",
    maker: "Cursor, VS Code & more",
    Mark: AnyAppMark,
    glow: "bg-cyan-500/15",
    theme: {
      bg: "linear-gradient(160deg, #0B1F26 0%, #070F12 100%)",
      border: "rgba(171,183,255,0.32)",
      glow: "rgba(171,183,255,0.2)",
      text: "#E6FAFD",
      muted: "rgba(230,250,253,0.62)",
      accent: "#ABB7FF",
      btnBg: "#ABB7FF",
      btnText: "#031317",
      chip: "rgba(171,183,255,0.12)",
    },
    clients: OTHER_CLIENTS,
    note: "SplitEase works with any app that supports remote MCP servers with OAuth sign-in.",
    href: "https://modelcontextprotocol.io/clients",
    cta: "See all MCP apps",
  },
];

// Capability cards show a small example of what the assistant answers. The
// names and amounts are illustrative only.
const CAPABILITIES = [
  {
    title: "Your groups",
    desc: "List every group you are in and who is in them.",
    rgb: "171,183,255",
    rows: [
      { a: "G", l: "Goa Trip", r: "5 members" },
      { a: "F", l: "Flatmates", r: "3 members" },
      { a: "O", l: "Office Lunch", r: "8 members" },
    ],
  },
  {
    title: "Balances",
    desc: "See who owes whom, in one group or across all of them.",
    rgb: "52,211,153",
    rows: [
      { a: "A", l: "Aman owes you", r: "₹1,200", tone: "pos" },
      { a: "R", l: "You owe Riya", r: "₹450", tone: "neg" },
      { a: "K", l: "Karan owes you", r: "₹800", tone: "pos" },
    ],
  },
  {
    title: "Recent expenses",
    desc: "Pull the latest expenses from any group, with amounts and payers.",
    rgb: "251,191,36",
    rows: [
      { a: "D", l: "Dinner · Riya paid", r: "₹3,200" },
      { a: "C", l: "Cab · You paid", r: "₹640" },
      { a: "H", l: "Hotel · Aman paid", r: "₹9,500" },
    ],
  },
  {
    title: "Create groups",
    desc: "Set up a trip, flat or team group with budget, dates and members in one message.",
    rgb: "167,139,250",
    chat: { q: "Create a Goa trip group, budget ₹40k, add riya@mail.com", ok: "Goa Trip is ready, Riya invited" },
  },
  {
    title: "Add bills",
    desc: "Equal, exact, percent or shares, even in another currency. It shows up live in the app.",
    rgb: "244,114,182",
    chat: { q: "Add ₹1,800 dinner in Goa Trip, split with Riya and Aman", ok: "Added, ₹600 each" },
  },
  {
    title: "Settle up",
    desc: "Record who paid whom. Payments you send wait for the other person to confirm.",
    rgb: "153,183,255",
    chat: { q: "Aman paid me back for the cab", ok: "Recorded ₹640, settled" },
  },
  {
    title: "Invites & members",
    desc: "Invite people, share a join link, accept invites and join groups by code.",
    rgb: "96,165,250",
    chat: { q: "Get me the invite link for Flatmates", ok: "Here's the link to share" },
  },
  {
    title: "Many bills at once",
    desc: "Paste a whole list or an itemised restaurant bill. Each item is split between the people who had it.",
    rgb: "251,146,60",
    rows: [
      { a: "P", l: "Pizza · You, Riya", r: "₹600" },
      { a: "W", l: "Wine · Riya", r: "₹300" },
      { a: "S", l: "Service · Everyone", r: "₹100" },
    ],
  },
  {
    title: "Any currency",
    desc: "Paid in dollars or baht on a trip? Today's exchange rate is applied for you.",
    rgb: "166,163,255",
    chat: { q: "Add $50 museum tickets to Goa Trip", ok: "Added ₹4,200 at today's rate" },
  },
  {
    title: "Fix mistakes",
    desc: "Rename a bill, change its category, or delete one you added. Balances update right away.",
    rgb: "248,113,113",
    chat: { q: "Delete the cab bill I added twice", ok: "Deleted, balances updated" },
  },
  {
    title: "Quick split",
    desc: "A one-off bill with people who are not in a group. Tick them off as they pay you back.",
    rgb: "163,230,53",
    rows: [
      { a: "A", l: "Aman", r: "Paid", tone: "pos" },
      { a: "R", l: "Riya", r: "₹1,050", tone: "neg" },
      { a: "K", l: "Karan", r: "₹1,050", tone: "neg" },
    ],
  },
  {
    title: "Monthly bills",
    desc: "Rent, WiFi and other monthly bills get added on their day. Pause or change them any time.",
    rgb: "250,204,21",
    rows: [
      { a: "R", l: "Rent · 1st", r: "₹30,000" },
      { a: "W", l: "WiFi · 5th", r: "₹999" },
      { a: "M", l: "Maid · 10th", r: "Paused" },
    ],
  },
];

const PROMPTS = [
  "How much do I owe across all my groups?",
  "Add ₹2,400 for groceries in Flatmates, split equally",
  "I paid Riya ₹500 back for the movie tickets",
  "Create a trip group Manali from 20 to 25 Dec and invite aman@mail.com",
  "Add rent ₹30,000 every month on the 1st in Flatmates",
  "What did we spend most on in the Goa trip?",
  "Add these to Goa Trip: cab 640, hotel 9500, scuba 3000 split with Aman",
  "Split a ₹4,200 team lunch between me, Aman, Riya and Karan",
  "Who has asked to join Book Club? Approve Omar",
  "Add 'Day 2: Old Goa and the spice farm' to the Goa trip plan",
  "Export the Goa trip expenses as a CSV",
  "Anything new in my notifications?",
];

const TRUST = [
  { icon: KeyRound, title: "Normal sign-in", desc: "You log in on the SplitEase page, as always. Your password never reaches the assistant." },
  { icon: ShieldCheck, title: "Short-lived access", desc: "Access tokens expire after an hour and refresh in the background." },
  { icon: Plug, title: "Disconnect any time", desc: "Remove the connector in your assistant and its access stops." },
];

const fadeUp = {
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
};

function Eyebrow({ children }) {
  return (
    <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400 sm:text-[11px]">
      {children}
    </p>
  );
}

function useCopy() {
  const [copied, setCopied] = useState("");
  const copy = async (key, text, message) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      toast.success(message);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      toast.error("Copy failed. Select the text and copy it manually.");
    }
  };
  return [copied, copy];
}

export default function McpPageClient() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const [active, setActive] = useState("claude");
  const [copied, copy] = useCopy();
  const [clientId, setClientId] = useState(OTHER_CLIENTS[0].id);
  const current = ASSISTANTS.find((a) => a.id === active);
  const t = current.theme;
  const client = current.clients?.find((c) => c.id === clientId) || current.clients?.[0];
  const steps = client ? client.steps : current.steps;
  const snippet = client ? client.snippet : current.command;
  const float = (delay) =>
    reducedMotion
      ? {}
      : { animate: { y: [0, -14, 0] }, transition: { duration: 6, delay, repeat: Infinity, ease: "easeInOut" } };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#030303] text-white">
      <SmoothScroll />

      {/* Hero */}
      <header className="relative px-6 pb-16 pt-28 text-center sm:pt-32">
        <div className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[680px] -translate-x-1/2 rounded-full bg-cyan-900/10 blur-[130px]" />
        <motion.img
          src="/stone-left.webp"
          alt=""
          {...float(0)}
          className="pointer-events-none absolute -left-10 top-36 hidden w-44 -rotate-12 opacity-70 lg:block xl:left-16"
          style={{ maskImage: "linear-gradient(180deg, black 55%, transparent)", WebkitMaskImage: "linear-gradient(180deg, black 55%, transparent)" }}
        />
        <motion.img
          src="/stone-right.webp"
          alt=""
          {...float(1.4)}
          className="pointer-events-none absolute -right-14 top-48 hidden w-64 rotate-12 opacity-70 lg:block xl:right-10"
          style={{ maskImage: "linear-gradient(180deg, black 55%, transparent)", WebkitMaskImage: "linear-gradient(180deg, black 55%, transparent)" }}
        />

        <Eyebrow>SplitEase MCP Server</Eyebrow>
        <h1 className="font-serif-premium relative z-10 mx-auto max-w-4xl text-4xl font-normal leading-[1.08] tracking-tight sm:text-5xl md:text-6xl">
          Connect SplitEase to your favourite AI
        </h1>
        <p className="relative z-10 mx-auto mt-5 max-w-2xl text-sm font-medium leading-relaxed text-white/60 sm:text-base">
          Paste one link into Claude, ChatGPT, Gemini, Grok or any MCP app, sign in once, and ask about your groups, balances and expenses in plain language.
        </p>

        {/* Assistant logos */}
        <div className="relative z-10 mx-auto mt-9 flex items-center justify-center gap-3 sm:gap-4">
          {ASSISTANTS.map(({ id, name, Mark, glow }) => (
            <button
              key={id}
              onClick={() => {
                setActive(id);
                document.getElementById("connect")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              aria-label={`Connect ${name}`}
              className="clickable group relative flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-[#0B0B0F] transition-all duration-300 hover:-translate-y-1 hover:border-white/25 sm:h-[72px] sm:w-[72px]"
            >
              <span className={`pointer-events-none absolute inset-2 rounded-full ${glow} blur-xl`} />
              <Mark className="relative h-8 w-8 sm:h-9 sm:w-9" />
            </button>
          ))}
        </div>

        {/* Copy link bar */}
        <div className="relative z-10 mx-auto mt-8 max-w-xl">
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#0B0B0F] p-1.5 pl-5 shadow-2xl">
            <Plug size={15} className="shrink-0 text-cyan-400" />
            <code className="min-w-0 flex-1 truncate text-left font-mono text-xs text-white/75 sm:text-sm">{MCP_URL}</code>
            <button
              onClick={() => copy("url", MCP_URL, "MCP link copied. Paste it into your assistant.")}
              className="clickable inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-black transition-transform duration-200 hover:scale-[1.03]"
            >
              {copied === "url" ? <Check size={15} /> : <Copy size={15} />}
              {copied === "url" ? "Copied" : "Copy link"}
            </button>
          </div>
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-white/35">
            Free · No token to copy · Sign in inside your assistant
          </p>
        </div>
      </header>

      {/* Connect guide */}
      <section id="connect" className="mx-auto max-w-5xl scroll-mt-24 px-6 pt-8 sm:pt-12">
        <Eyebrow>How to connect</Eyebrow>
        <h2 className="font-serif-premium max-w-xl text-3xl font-normal tracking-tight sm:text-4xl">
          Pick your assistant, paste the link
        </h2>

        <div className="mt-10 grid gap-5 lg:grid-cols-[260px_1fr]">
          <div role="tablist" aria-label="Assistant" className="flex gap-3 overflow-x-auto lg:flex-col lg:overflow-visible">
            {ASSISTANTS.map(({ id, name, maker, Mark, theme }) => {
              const on = id === active;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setActive(id)}
                  data-assistant={id}
                  style={on ? { borderColor: theme.border, background: theme.bg } : undefined}
                  className={`clickable flex min-w-[170px] flex-1 items-center gap-3 rounded-2xl border p-4 text-left transition-colors duration-300 lg:flex-none ${
                    on ? "landing-keep-dark mcp-brand" : "border-white/[0.08] bg-[#0B0B0F] hover:border-white/20"
                  }`}
                >
                  <Mark className="h-7 w-7 shrink-0" />
                  <span>
                    <span className="block text-sm font-bold text-white">{name}</span>
                    <span className="block text-[11px] text-white/40">{maker}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* landing-keep-dark: on the white look this panel stays the assistant's
              own dark screen, so the brand colours below are shown as written */}
          <div
            data-assistant={current.id}
            className="landing-keep-dark mcp-brand relative min-h-[360px] overflow-hidden rounded-2xl border p-6 transition-[background,border-color] duration-500 sm:p-8"
            style={{ background: t.bg, borderColor: t.border, color: t.text }}
          >
            <div
              className="pointer-events-none absolute -right-10 -top-10 h-64 w-64 rounded-full blur-3xl transition-colors duration-500"
              style={{ background: t.glow }}
            />
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="relative"
              >
                <div className="flex items-center gap-3">
                  <current.Mark className="h-9 w-9" />
                  <h3 className={`text-xl font-bold ${t.serif ? "font-serif-premium !font-normal text-2xl" : ""}`}>
                    Connect {current.name}
                  </h3>
                </div>

                {current.clients && (
                  <div role="tablist" aria-label="App" className="mt-6 flex flex-wrap gap-2">
                    {current.clients.map((c) => {
                      const on = c.id === client.id;
                      return (
                        <button
                          key={c.id}
                          role="tab"
                          aria-selected={on}
                          onClick={() => setClientId(c.id)}
                          style={on ? { background: t.accent, color: t.btnText, borderColor: t.accent } : { borderColor: t.border, color: t.muted }}
                          className="clickable rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors duration-200 hover:bg-white/[0.06]"
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                )}

                <ol className="mt-6 space-y-4">
                  {steps.map((step, i) => (
                    <li key={step} className="flex items-start gap-3 text-sm leading-relaxed" style={{ color: t.muted }}>
                      <span
                        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold"
                        style={{ background: t.chip, color: t.accent }}
                      >
                        {i + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>

                {snippet && (
                  <div className="mt-5 overflow-hidden rounded-xl border border-white/10 bg-black/50">
                    {client?.file && (
                      <div className="border-b border-white/10 px-3 py-1.5 font-mono text-[10px] text-white/40">{client.file}</div>
                    )}
                    <div className="flex items-start gap-2 p-3">
                    <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed" style={{ color: t.accent }}>
                      {snippet}
                    </pre>
                    <button
                      onClick={() => copy("cmd", snippet, client?.file ? "Config copied." : "Command copied.")}
                      aria-label="Copy command"
                      className="clickable shrink-0 rounded-lg border border-white/10 p-2 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      {copied === "cmd" ? <Check size={14} className="text-emerald-300" /> : <Copy size={14} />}
                    </button>
                    </div>
                  </div>
                )}

                <p className="mt-5 text-xs leading-relaxed opacity-50">{current.note}</p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => copy("url", MCP_URL, "MCP link copied. Paste it into your assistant.")}
                    style={{ background: t.btnBg, color: t.btnText }}
                    className="clickable inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold transition-transform duration-200 hover:scale-[1.03]"
                  >
                    {copied === "url" ? <Check size={15} /> : <Copy size={15} />}
                    {copied === "url" ? "Copied" : "Copy MCP link"}
                  </button>
                  <a
                    href={current.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: t.accent, borderColor: t.border }}
                    className="clickable inline-flex items-center gap-1.5 rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-white/[0.06]"
                  >
                    {current.cta}
                    <ArrowUpRight size={14} />
                  </a>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* What you can do */}
      <section className="mx-auto max-w-6xl px-6 pt-24 sm:pt-32">
        <Eyebrow>What you can do</Eyebrow>
        <h2 className="font-serif-premium max-w-xl text-3xl font-normal tracking-tight sm:text-4xl">
          Run your groups from the chat, in your own words
        </h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CAPABILITIES.map((item, i) => (
            <motion.div
              key={item.title}
              {...fadeUp}
              transition={{ duration: 0.55, delay: (i % 4) * 0.08, ease: "easeOut" }}
              className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0B0B0F] p-3 transition-all duration-500 hover:-translate-y-1 hover:border-white/20"
              style={{ boxShadow: "0 30px 60px -40px rgba(0,0,0,0.9)" }}
            >
              {/* example preview */}
              <div
                className="mcp-tile relative flex h-52 flex-col justify-center gap-2 overflow-hidden rounded-2xl border border-white/[0.06] p-4"
                style={{ background: `linear-gradient(160deg, rgba(${item.rgb},0.2) 0%, rgba(${item.rgb},0.04) 55%, #070709 100%)` }}
              >
                <div
                  className="mcp-tile-glow pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full blur-3xl"
                  style={{ background: `rgba(${item.rgb},0.3)` }}
                />
                <span className="absolute right-3 top-2.5 font-mono text-[8px] font-bold uppercase tracking-[0.2em] text-white/25">
                  Example
                </span>

                {item.rows?.map((row, r) => (
                  <div
                    key={row.l}
                    className="relative flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-black/45 px-3 py-2 backdrop-blur-sm transition-transform duration-500 ease-out group-hover:translate-x-1"
                    style={{ transitionDelay: `${r * 60}ms` }}
                  >
                    <span
                      className="mcp-tile-chip flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                      style={{ background: `rgba(${item.rgb},0.2)`, color: `rgb(${item.rgb})` }}
                    >
                      {row.a}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-white/80">{row.l}</span>
                    <span
                      className={`shrink-0 font-mono text-xs font-bold ${
                        row.tone === "pos" ? "text-emerald-300" : row.tone === "neg" ? "text-rose-300" : "text-white/60"
                      }`}
                    >
                      {row.r}
                    </span>
                  </div>
                ))}

                {item.chat && (
                  <>
                    <div className="relative ml-auto max-w-[88%] rounded-2xl rounded-br-md border border-white/10 bg-white/10 px-3.5 py-2 text-xs font-medium text-white/85">
                      {item.chat.q}
                    </div>
                    <div
                      className="mcp-tile-reply relative max-w-[88%] rounded-2xl rounded-bl-md border px-3.5 py-2 text-xs font-semibold transition-transform duration-500 group-hover:translate-x-1"
                      style={{ borderColor: `rgba(${item.rgb},0.4)`, background: `rgba(${item.rgb},0.14)`, color: `rgb(${item.rgb})` }}
                    >
                      {item.chat.ok}
                    </div>
                  </>
                )}
              </div>

              <div className="px-3 pb-4 pt-6">
                <h3 className="text-xl font-bold tracking-tight text-white">{item.title}</h3>
                <p className="mt-2.5 text-[15px] leading-relaxed text-white/55">{item.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>

        <motion.div {...fadeUp} className="mt-10 rounded-2xl border border-white/[0.08] bg-[#0B0B0F] p-6 sm:p-8">
          <p className="mb-4 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">
            <MessageSquareText size={13} className="text-cyan-400" />
            Try asking
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {PROMPTS.map((q) => (
              <button
                key={q}
                onClick={() => copy(q, q, "Question copied.")}
                className="clickable group flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-3 text-left text-sm text-white/70 transition-colors hover:bg-white/[0.07] hover:text-white"
              >
                <span>&ldquo;{q}&rdquo;</span>
                {copied === q ? (
                  <Check size={14} className="shrink-0 text-emerald-300" />
                ) : (
                  <Copy size={14} className="shrink-0 text-white/25 group-hover:text-white/60" />
                )}
              </button>
            ))}
          </div>
        </motion.div>
      </section>

      {/* Trust */}
      <section className="mx-auto max-w-6xl px-6 pt-24 sm:pt-32">
        <Eyebrow>Safe by design</Eyebrow>
        <h2 className="font-serif-premium max-w-xl text-3xl font-normal tracking-tight sm:text-4xl">
          You stay in control of the connection
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {TRUST.map((item, i) => (
            <motion.div
              key={item.title}
              {...fadeUp}
              transition={{ duration: 0.55, delay: i * 0.1, ease: "easeOut" }}
              className="rounded-2xl border border-white/[0.08] bg-[#0B0B0F] p-6"
            >
              <span className="lp-tone-chip flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20">
                <item.icon size={18} />
              </span>
              <h3 className="mt-4 text-base font-bold text-white">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/50">{item.desc}</p>
            </motion.div>
          ))}
        </div>
        <p className="mt-6 flex items-center gap-2 text-xs text-white/35">
          <CheckCircle2 size={14} className="text-emerald-400/70" />
          Need an account first?{" "}
          <Link href="/register" className="tap-area font-semibold text-white/60 underline-offset-4 hover:text-white hover:underline">
            Sign up free
          </Link>
        </p>
      </section>

      {/* Final CTA */}
      <section className="relative overflow-hidden px-6 pb-28 pt-24 text-center sm:pt-32">
        <div className="pointer-events-none absolute bottom-0 left-1/2 h-[300px] w-[600px] -translate-x-1/2 rounded-full bg-cyan-900/10 blur-[120px]" />
        <h2 className="font-serif-premium mx-auto max-w-2xl text-3xl font-normal leading-[1.15] tracking-tight sm:text-4xl md:text-5xl">
          One link. Every assistant.
        </h2>
        <p className="mx-auto mt-4 max-w-md text-sm font-medium text-white/50 sm:text-base">
          Copy the link, paste it into your assistant and start asking.
        </p>
        <div className="relative z-10 mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => copy("url", MCP_URL, "MCP link copied. Paste it into your assistant.")}
            className="clickable inline-flex items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-bold text-black transition-transform duration-200 hover:scale-[1.03]"
          >
            {copied === "url" ? <Check size={16} /> : <Copy size={16} />}
            {copied === "url" ? "Copied" : "Copy MCP link"}
          </button>
          <button
            onClick={() => router.push("/platforms")}
            className="clickable inline-flex items-center gap-2 rounded-full border border-white/15 px-7 py-3 text-sm font-bold text-white/80 transition-colors hover:bg-white/[0.06]"
          >
            All platforms
            <ArrowRight size={16} />
          </button>
        </div>
      </section>

      <Footer />
    </div>
  );
}
