"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Pause, Volume2, VolumeX } from "lucide-react";

// Narrated product walkthrough right after the hero, shown in one clean card.
// Desktop visitors get the web-app film; phone visitors get the Android-app film.
// Only the matching video is ever loaded, and only once the section scrolls near
// the viewport. It stays still until the card is well inside the screen, then
// plays (muted, subtitles are burned in); it pauses when the card leaves.
// The controls are play / pause and sound on / off. If the visitor pauses it, it
// stays paused. Browsers only autoplay muted video, so sound is opt-in.
// The files are hosted on Cloudinary (splitease/landing), not in /public.
// The section is `landing-keep-dark`, so colours here are the REAL colours.

const VIDEOS = {
  desktop: {
    src: "https://res.cloudinary.com/dgznxox5m/video/upload/v1796583100/splitease/landing/walkthrough-desktop.mp4",
    poster: "https://res.cloudinary.com/dgznxox5m/image/upload/f_auto,q_auto/v1796583119/splitease/landing/walkthrough-desktop-poster.jpg",
  },
  mobile: {
    src: "https://res.cloudinary.com/dgznxox5m/video/upload/v1796583115/splitease/landing/walkthrough-mobile.mp4",
    poster: "https://res.cloudinary.com/dgznxox5m/image/upload/f_auto,q_auto/v1796583120/splitease/landing/walkthrough-mobile-poster.jpg",
  },
};

const CONTROL =
  "grid h-[42px] w-[42px] place-items-center rounded-full bg-[#14142b]/80 text-white shadow-[0_10px_24px_-10px_rgba(20,20,43,.6)] backdrop-blur-md transition-transform duration-200 hover:scale-[1.07] hover:bg-[#14142b] sm:h-[52px] sm:w-[52px]";

export default function WalkthroughVideoSection() {
  const [kind, setKind] = useState(null); // null until we know the screen size
  const [near, setNear] = useState(false); // section is close enough to start loading
  const [paused, setPaused] = useState(true);
  const [muted, setMuted] = useState(true);
  const sectionRef = useRef(null);
  const cardRef = useRef(null);
  const videoRef = useRef(null);
  const userPaused = useRef(false);

  // Pick the film for this screen, and switch if the window is resized across the breakpoint.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const pick = () => setKind(mq.matches ? "mobile" : "desktop");
    pick();
    mq.addEventListener("change", pick);
    return () => mq.removeEventListener("change", pick);
  }, []);

  // Start loading only when the section gets close.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Play once the card is well inside the screen, pause when it leaves.
  useEffect(() => {
    const v = videoRef.current, el = cardRef.current;
    if (!v || !el || !near) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.intersectionRatio >= 0.6) {
          // If the browser refuses to resume with sound, carry on muted.
          if (!reduce && !userPaused.current) v.play().catch(() => { v.muted = true; setMuted(true); v.play().catch(() => {}); });
        }
        else if (e.intersectionRatio < 0.25) v.pause();
      },
      { threshold: [0, 0.25, 0.6, 0.9] }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [near, kind]);

  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { userPaused.current = false; v.play().catch(() => {}); }
    else { userPaused.current = true; v.pause(); }
  };

  // Turning sound on also starts the film if it was paused.
  const toggleSound = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted && v.paused) { userPaused.current = false; v.play().catch(() => {}); }
  };

  const cfg = kind ? VIDEOS[kind] : null;

  return (
    <section ref={sectionRef} id="walkthrough" className="landing-keep-dark relative w-full bg-white py-14 text-[#14142b] sm:py-20">
      <div className="mx-auto max-w-[1040px] px-4 sm:px-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
          <h2 className="font-serif-premium text-[2.6rem] font-normal leading-none tracking-[-0.01em] sm:text-[3.6rem] lg:text-[4.1rem]">
            See a whole trip <i className="text-[#2b2870]">settle.</i>
          </h2>
          <p className="max-w-[370px] text-[15px] text-[#5b5b72] sm:text-[16.5px]">
            One Goa trip, start to finish: the group, the bills, a payment in dollars, and four friends back to zero.
          </p>
        </div>

        <div
          ref={cardRef}
          className="rounded-[22px] bg-white p-2 shadow-[0_0_0_1px_rgba(20,20,43,.07),0_2px_6px_rgba(20,20,43,.04),0_40px_80px_-44px_rgba(20,20,43,.5)] sm:rounded-[30px] sm:p-3"
        >
          <div className="relative aspect-video cursor-pointer overflow-hidden rounded-[15px] bg-[#faf8f1] sm:rounded-[20px]" onClick={toggle}>
            {cfg && (
              <video
                key={kind}
                ref={videoRef}
                className="absolute inset-0 h-full w-full object-cover"
                muted={muted}
                playsInline
                loop
                preload={near ? "metadata" : "none"}
                poster={cfg.poster}
                src={near ? cfg.src : undefined}
                onPlay={() => setPaused(false)}
                onPause={() => setPaused(true)}
                aria-label="SplitEase walkthrough video"
              />
            )}
            <div className="absolute bottom-2.5 left-2.5 z-10 flex gap-2 sm:bottom-[18px] sm:left-[18px] sm:gap-3" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={toggle}
                aria-label={paused ? "Play" : "Pause"}
                className={CONTROL}
              >
                {paused ? (
                  <Play className="ml-0.5 h-[18px] w-[18px] sm:h-[22px] sm:w-[22px]" fill="currentColor" strokeWidth={0} />
                ) : (
                  <Pause className="h-[18px] w-[18px] sm:h-[22px] sm:w-[22px]" fill="currentColor" strokeWidth={0} />
                )}
              </button>
              <button
                type="button"
                onClick={toggleSound}
                aria-label={muted ? "Turn sound on" : "Turn sound off"}
                className={CONTROL}
              >
                {muted ? (
                  <VolumeX className="h-[18px] w-[18px] sm:h-[22px] sm:w-[22px]" />
                ) : (
                  <Volume2 className="h-[18px] w-[18px] sm:h-[22px] sm:w-[22px]" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
