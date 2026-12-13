"use client";

import { WifiOff, Bell, Lock } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import useLandingLight from "@/lib/useLandingLight";
import { HERO_GLOW } from "@/components/help/helpTones";

const BUILD_URL = "https://expo.dev/accounts/gautampandit/projects/splitApp/builds/f7aba359-04fc-46bb-86bd-203fe4ab2971";
const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.kunal.splitapp";

const FEATURES = [
  {
    icon: WifiOff,
    title: "Works Offline",
    desc: "Track expenses even without internet",
    tone: "bg-indigo-500/10 text-indigo-600 ring-indigo-500/20 dark:bg-indigo-400/10 dark:text-indigo-300 dark:ring-indigo-400/25",
  },
  {
    icon: Bell,
    title: "Push Notifications",
    desc: "Get instant alerts for new expenses",
    tone: "bg-amber-500/10 text-amber-600 ring-amber-500/20 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/25",
  },
  {
    icon: Lock,
    title: "Secure & Private",
    desc: "Your data is encrypted and safe",
    tone: "bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/25",
  },
];

// Small phone mockup of the app home screen. Rendered with exact colours
// (landing-keep-dark) so it looks the same on every theme.
function PhoneMock() {
  return (
    <div className="landing-keep-dark relative mx-auto w-40 rounded-[28px] bg-[#14142b] p-1.5 shadow-[0_30px_60px_-24px_rgba(49,46,129,0.6)] ring-1 ring-white/10">
      <div className="overflow-hidden rounded-[22px] bg-white">
        <div className="flex h-5 items-center justify-center bg-white">
          <div className="h-1 w-10 rounded-full bg-slate-200" />
        </div>
        <div className="bg-gradient-to-br from-[#6369da] to-[#494fa8] px-3 pb-3 pt-2 text-left">
          <div className="text-[7px] font-semibold uppercase tracking-wider text-indigo-100">Goa Trip</div>
          <div className="text-sm font-extrabold text-white">₹12,480</div>
          <div className="mt-1 flex -space-x-1">
            {["bg-[#eef0ff]", "bg-[#c7cbff]", "bg-[#a0a6ff]"].map((c) => (
              <span key={c} className={`h-3 w-3 rounded-full ring-1 ring-white ${c}`} />
            ))}
          </div>
        </div>
        <div className="space-y-1.5 px-2.5 py-2.5">
          {[
            ["bg-[#c7cbff]", "w-14", "₹2,400"],
            ["bg-[#dfe1fb]", "w-10", "₹960"],
            ["bg-[#eceefe]", "w-12", "₹840"],
          ].map(([chip, w, amt]) => (
            <div key={amt} className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-1.5 py-1">
              <span className={`h-3.5 w-3.5 rounded-md ${chip}`} />
              <span className={`h-1.5 ${w} rounded bg-slate-200`} />
              <span className="ml-auto text-[7px] font-bold text-slate-700">{amt}</span>
            </div>
          ))}
          <div className="flex gap-1 pt-0.5">
            <div className="h-4 flex-1 rounded-md bg-[#6369da]" />
            <div className="h-4 flex-1 rounded-md bg-slate-100" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DownloadAppPage() {
  const landingLight = useLandingLight();

  return (
    // Logged-out (white look): clear the fixed marketing navbar; logged-in pages
    // already get top padding from MainWrapper.
    <div className={`${landingLight ? "dark theme-scope pt-28 " : "pt-8 "}min-h-screen bg-background pb-28 sm:pb-20 px-3 sm:px-4`}>
      <div className="max-w-3xl mx-auto space-y-6">

        {/* Hero */}
        <section className="lp-card relative overflow-hidden rounded-3xl border border-indigo-500/15 bg-card px-6 py-10 shadow-sm sm:px-10 dark:border-indigo-400/15">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={HERO_GLOW} />
          <div className="relative grid items-center gap-10 sm:grid-cols-[1fr_auto]">
            <div className="text-center sm:text-left">
              <p className="lp-eyebrow mb-2 text-xs font-bold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-300">Mobile app</p>
              <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                Take SplitEase{" "}
                <span className="lp-accent-word bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-indigo-300 dark:to-violet-300">everywhere</span>
              </h1>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground sm:max-w-md">
                Manage your groups and expenses on the go - available on iOS and Android.
              </p>

              {/* Store buttons: exact colours on every theme */}
              <div className="landing-keep-dark mt-6 flex flex-wrap justify-center gap-3 sm:justify-start">
                <a
                  href={BUILD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 rounded-xl bg-[#14142b] px-4 py-2.5 text-white shadow-sm ring-1 ring-white/10 transition hover:-translate-y-0.5 hover:bg-[#1e1b54]"
                >
                  <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 fill-white">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
                  </svg>
                  <div className="text-left leading-tight">
                    <p className="text-[9px] font-medium uppercase tracking-wider opacity-80">Download on the</p>
                    <p className="text-sm font-bold">App Store</p>
                  </div>
                </a>
                <a
                  href={PLAY_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center overflow-hidden rounded-xl shadow-sm transition hover:-translate-y-0.5 hover:opacity-90"
                >
                  <img
                    src="https://play.google.com/intl/en_us/badges/static/images/badges/en_badge_web_generic.png"
                    alt="Get it on Google Play"
                    className="h-[52px] w-auto"
                  />
                </a>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Available on iOS 14+ and Android 8.0+</p>
            </div>

            <PhoneMock />
          </div>
        </section>

        <div className="grid gap-6 sm:grid-cols-[auto_1fr]">
          {/* QR code card. Hidden on phones (below 640px): a phone cannot scan its own
              screen, and the store buttons above do the same job there. */}
          <div className="lp-card hidden flex-col items-center gap-4 rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:flex">
            <p className="text-sm font-semibold text-foreground">Scan to get it on Google Play</p>
            {/* QR stays exact (dark on white) so every camera can read it */}
            <div className="landing-keep-dark rounded-2xl bg-gradient-to-br from-[#6369da] to-[#494fa8] p-[3px] shadow-[0_16px_40px_-20px_rgba(73,79,168,0.7)]">
              <div className="rounded-[14px] bg-white p-4">
                <QRCodeSVG
                  value={PLAY_STORE_URL}
                  size={150}
                  bgColor="#ffffff"
                  fgColor="#1e1b4b"
                  level="M"
                  includeMargin={false}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Point your phone camera at the code</p>
          </div>

          {/* Feature highlights */}
          <div className="grid gap-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="lp-card flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm transition-transform hover:-translate-y-0.5">
                  <span className={`lp-tone-chip flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ${f.tone}`}>
                    <Icon size={20} />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-foreground">{f.title}</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">{f.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
