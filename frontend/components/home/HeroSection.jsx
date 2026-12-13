"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { GooglePlayIcon, PLAY_STORE_URL } from "@/components/PlayStoreLink";
import HeroCreateGroupPhone from "./HeroCreateGroupPhone";

// Landing hero: headline left, an Android phone playing the real
// create-group flow right. The section is `landing-keep-dark`, so every
// colour here is the REAL colour (the landing page itself is inverted).
export default function HeroSection() {
  const router = useRouter();

  return (
    <section className="landing-keep-dark relative w-full overflow-hidden bg-white pt-28 pb-20 sm:pt-32 sm:pb-24 text-[#14142b]">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-14 gap-y-14 px-5 sm:px-8">

        {/* Copy */}
        <div className="min-w-0 flex-[1_1_520px]">
          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            className="font-serif-premium text-[3.25rem] font-normal leading-[0.98] tracking-[-0.01em] sm:text-[4.5rem] lg:text-[5.5rem]"
          >
            Split{" "}
            {/* hero-friends-expense-640.webp is a 640px copy (27 KB) of hero-friends-expense.png (1.8 MB).
                The pill is at most about 200px wide, so the small copy is enough on any screen. */}
            <span className="inline-block h-[0.74em] w-[1.7em] overflow-hidden rounded-full align-[-0.05em]" aria-hidden="true">
              <img src="/hero-friends-expense-640.webp" alt="" decoding="async" className="h-full w-full scale-[1.35] object-cover" />
            </span>
            <br />
            with friends.
            <br />
            Settle{" "}
            <span className="inline-block h-[0.7em] w-[1.5em] overflow-hidden rounded-full bg-[#181818] align-[-0.04em]" aria-hidden="true">
              <video autoPlay loop muted playsInline preload="metadata" poster="/hero-friends-expense-640.webp" className="h-full w-full object-cover">
                <source src="https://res.cloudinary.com/dgznxox5m/video/upload/v1796583118/splitease/landing/hero-video.webm" type="video/webm" />
              </video>
            </span>
            <br />
            with ease.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.12, ease: "easeOut" }}
            className="mt-7 max-w-[480px] text-[17px] leading-[1.6] text-[#3f3f55] sm:text-[19px]"
          >
            For trips, flatmates and dinners out. Add bills in any currency, even with no signal.
            SplitEase works out who pays whom, in as few payments as possible.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.22, ease: "easeOut" }}
            className="mt-8 flex flex-wrap items-center gap-3.5"
          >
            <button
              onClick={() => router.push("/register")}
              className="landing-indigo-button h-14 cursor-pointer rounded-full bg-[#2b2870] px-[30px] text-base font-semibold text-white shadow-[0_14px_30px_-16px_rgba(43,40,112,0.9)] transition-colors hover:bg-[#1e1b54]"
            >
              Start splitting for free
            </button>
            <a
              href={PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="landing-play-button inline-flex h-14 items-center gap-2.5 rounded-full border border-[#e5e5ed] bg-white pl-5 pr-6 text-[#202033] transition-colors"
            >
              <GooglePlayIcon className="h-[22px] w-[22px] shrink-0" />
              <span className="flex flex-col leading-[1.1]">
                <span className="text-[10px] tracking-[0.04em]">GET IT ON</span>
                <span className="text-[17px] font-semibold">Google Play</span>
              </span>
            </a>
          </motion.div>

          <p className="mt-6 flex flex-wrap gap-x-[18px] gap-y-1.5 text-sm font-medium text-[#55556b]">
            <span>Free to use</span><span className="text-[#c9c8de]">/</span>
            <span>Works offline</span><span className="text-[#c9c8de]">/</span>
            <span>Any currency</span><span className="text-[#c9c8de]">/</span>
            <span>Android and web</span>
          </p>
        </div>

        {/* Phone */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="min-w-0 flex-[1_1_560px]"
        >
          <HeroCreateGroupPhone />
        </motion.div>
      </div>
    </section>
  );
}
