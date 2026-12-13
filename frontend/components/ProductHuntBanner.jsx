"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronUp, Rocket, X } from "lucide-react";
import useLandingLight from "@/lib/useLandingLight";

// Floating "we're live on Product Hunt" bar for logged-out visitors on the
// marketing pages. It links to the launch page, where the upvote button is.
// Closing it hides it for good on that browser (localStorage).
// The bar is `landing-keep-dark`, so the colours here are the REAL colours.

const LAUNCH_URL = "https://www.producthunt.com/posts/splitease-3";
const DISMISS_KEY = "sePhBannerClosed";
const HIDE_ON = /^\/(login|register|reset-password)(\/|$)/;

export default function ProductHuntBanner() {
  const pathname = usePathname() || "";
  const landingLight = useLandingLight();
  const [closed, setClosed] = useState(true); // stay hidden until we have read storage

  useEffect(() => {
    try { setClosed(localStorage.getItem(DISMISS_KEY) === "1"); } catch { setClosed(false); }
  }, []);

  const visible = landingLight && !closed && !HIDE_ON.test(pathname);

  // Lets the scroll-to-top button and the install prompt sit above the bar.
  useEffect(() => {
    document.documentElement.classList.toggle("ph-banner-on", visible);
    return () => document.documentElement.classList.remove("ph-banner-on");
  }, [visible]);

  if (!visible) return null;

  const close = () => {
    setClosed(true);
    try { localStorage.setItem(DISMISS_KEY, "1"); } catch {}
  };

  return (
    <div className="pointer-events-none fixed inset-x-2.5 bottom-2.5 z-[60] flex justify-center sm:inset-x-5 sm:bottom-4">
      <div
        role="region"
        aria-label="Product Hunt launch"
        className="landing-keep-dark ph-banner ph-banner-in pointer-events-auto relative flex w-full items-center gap-2.5 overflow-hidden rounded-2xl py-2 pl-3 pr-11 text-white sm:w-auto sm:gap-4 sm:rounded-[18px] sm:py-2 sm:pl-5 sm:pr-16"
      >
        {/* Maker photo with a small Product Hunt badge */}
        <span className="relative shrink-0" aria-hidden="true">
          <img
            src="/ph-maker.jpg"
            alt=""
            width="40"
            height="40"
            className="h-9 w-9 rounded-full object-cover ring-2 ring-white/90 sm:h-9 sm:w-9"
          />
          <span className="absolute -bottom-0.5 -right-1 grid h-[17px] w-[17px] place-items-center rounded-full bg-[#da552f] ring-2 ring-[#767ac7]">
            <svg viewBox="0 0 24 24" className="h-[11px] w-[11px]" fill="#fff">
              <path d="M8 5h6.2a4.3 4.3 0 0 1 0 8.6H10.6V19H8V5Zm2.6 2.5v3.6h3.4a1.8 1.8 0 0 0 0-3.6h-3.4Z" />
            </svg>
          </span>
        </span>

        {/* Two short lines on phones, one line from sm up */}
        <p className="min-w-0 flex-1 text-[13px] font-medium leading-tight sm:flex-none sm:text-[15.5px]">
          <span className="block text-white/85 sm:inline sm:text-white">We&rsquo;re live on </span>
          <span className="inline-flex items-center gap-1.5 font-bold sm:font-medium">
            Product Hunt
            <Rocket className="h-3.5 w-3.5 sm:h-[18px] sm:w-[18px]" strokeWidth={2.2} aria-hidden="true" />
          </span>
        </p>

        <a
          href={LAUNCH_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="ph-banner-btn inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-[13px] font-bold sm:px-4 sm:py-2 sm:text-sm"
        >
          <ChevronUp className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
          <span className="hidden sm:inline">Upvote SplitEase</span>
          <span className="sm:hidden">Upvote</span>
        </a>

        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-white/75 transition-colors hover:bg-white/15 hover:text-white sm:right-4"
        >
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
