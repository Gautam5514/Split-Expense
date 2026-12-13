"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Pause, Volume2, VolumeX, Signal, Wifi, BatteryFull } from "lucide-react";
import styles from "./TestimonialsSection.module.css";

// A phone in the middle; the written quotes drift past behind it in two rows, one to
// the left and one to the right. On phones the rows sit under the phone instead.
// The phone plays the quotes that have a `pull` line as stories: a bar per story on
// top, tap the right side for the next one, the left side for the previous one, hold
// to pause. `pull` is always a sentence taken from that person's own quote.
// The section is `landing-keep-dark`, so colours here are the REAL colours.
//
// TESTIMONIAL_VIDEO: put a real customer's portrait (9:16) video here and the phone
// plays it full screen with their name on it instead of the stories, for example
//   { src: "https://.../priya.mp4", poster: "https://.../priya.jpg", name: "Priya Sharma", role: "Frequent Traveler" }
const TESTIMONIAL_VIDEO = null;
const STORY_SECONDS = 6;

// Note: testimonial cards intentionally carry no third-party company logos or
// "platform" badges - attaching a real company's brand to a quote implies an
// affiliation/endorsement we haven't verified, which is misleading.
const TESTIMONIALS = [
  {
    quote: "We used SplitEase for a 10-day Goa trip with 6 friends. The QR invite got everyone in the group in 30 seconds. No more 'who paid for what?' arguments or complex spreadsheets that nobody ends up understanding.",
    author: "Rohan Mehta",
    pull: "The QR invite got everyone in the group in 30 seconds.",
    role: "Travel Group Organiser",
    avatar: "RM",
    gradient: "from-cyan-500 to-cyan-600",
  },
  {
    quote: "The receipt photo attachment is handy. I snap a photo of the bill and it's right there on the expense so everyone can see what they're paying for. Saved us so much back-and-forth at restaurants and grocery stores.",
    author: "Priya Sharma",
    role: "Frequent Traveler",
    avatar: "PS",
    gradient: "from-cyan-500 to-cyan-600",
  },
  {
    quote: "The smart settlement suggestions figured out that two of us owed each other money across different groups and suggested a single net settlement. That's genuinely smart. It saves so many awkward follow-up chats.",
    author: "Aditya Kulkarni",
    pull: "It saves so many awkward follow-up chats.",
    role: "Office Trip Coordinator",
    avatar: "AK",
    gradient: "from-cyan-500 to-cyan-600",
  },
  {
    quote: "I travel solo a lot but meet up with people along the way. SplitEase makes it incredibly simple to create temporary split groups for a few days at a time.",
    author: "Sneha Gupta",
    role: "Backpacker & Nomad",
    avatar: "SG",
    gradient: "from-cyan-500 to-cyan-500",
  },
  {
    quote: "Organized our annual 25-person team retreat. SplitEase handled the complexity like a dream. The division by weights for kids vs adults was a lifesaver. Everyone was clear on their dues within minutes of the retreat ending.",
    author: "Vikram Malhotra",
    pull: "Everyone was clear on their dues within minutes of the retreat ending.",
    role: "HR Operations Lead",
    avatar: "VM",
    gradient: "from-cyan-600 to-cyan-500",
  },
  {
    quote: "The visual settlement charts are beautiful. It is so easy to see the flow of money. The dark mode matches my aesthetic perfectly. Very clean UI and zero lag.",
    author: "Ananya Sen",
    role: "UI/UX Designer",
    avatar: "AS",
    gradient: "from-cyan-600 to-cyan-500",
  },
  {
    quote: "Usually, splitting bills on weekend road trips takes days of nagging in WhatsApp groups. With SplitEase, we requested settlements right in the app and everyone confirmed before we even got back home. Absolute game-changer.",
    author: "Kabir Shah",
    pull: "Everyone confirmed before we even got back home.",
    role: "Weekend Explorer",
    avatar: "KS",
    gradient: "from-cyan-500 to-cyan-600",
  },
  {
    quote: "Honestly, the best expense splitter I've used. The feature to attach photos of receipts to specific expense items is super useful so everyone knows exactly what they're paying for. Simple, sleek, and fast.",
    author: "Riya Verma",
    role: "Food & Travel Blogger",
    avatar: "RV",
    gradient: "from-cyan-600 to-cyan-700",
  },
];

const STORIES = TESTIMONIALS.filter((t) => t.pull);
const CONTROL =
  "grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white backdrop-blur-md transition-transform duration-200 hover:scale-[1.07] hover:bg-white/25";

function QuoteCard({ t }) {
  return (
    <figure className="flex w-[264px] shrink-0 flex-col justify-between rounded-[20px] bg-white p-5 shadow-[0_0_0_1px_rgba(20,20,43,.07),0_18px_40px_-28px_rgba(20,20,43,.35)] sm:w-[310px]">
      <blockquote className="text-[13.5px] leading-[1.6] text-[#3d3d55]">
        <span aria-hidden="true" className="mb-1 block font-serif-premium text-[34px] leading-[0.7] text-[#5259bc]">&ldquo;</span>
        {t.quote}
      </blockquote>
      <figcaption className="mt-4 flex items-center gap-3 border-t border-[#14142b]/[0.07] pt-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#eeeefc] text-[11px] font-bold tracking-wide text-[#494fa8]">{t.avatar}</span>
        <span className="min-w-0">
          <span className="block text-[13px] font-semibold text-[#14142b]">{t.author}</span>
          <span className="block text-[11.5px] text-[#686880]">{t.role}</span>
        </span>
      </figcaption>
    </figure>
  );
}

function Row({ items, reverse }) {
  return (
    <div className={`${styles.track} ${reverse ? styles.trackReverse : ""}`}>
      {[0, 1].map((copy) => (
        <div key={copy} className={styles.group} aria-hidden={copy === 1 ? "true" : undefined}>
          {items.map((t) => <QuoteCard key={t.author} t={t} />)}
        </div>
      ))}
    </div>
  );
}

// Quotes as stories.
function Stories({ running }) {
  const [index, setIndex] = useState(0);
  const [held, setHeld] = useState(false);
  const story = STORIES[index];
  const go = (step) => setIndex((i) => (i + step + STORIES.length) % STORIES.length);
  const play = running && !held;
  return (
    <div
      className="absolute inset-0 flex select-none flex-col bg-[#2b2870] px-5 pb-8 pt-12 text-white"
      onPointerDown={() => setHeld(true)}
      onPointerUp={() => setHeld(false)}
      onPointerLeave={() => setHeld(false)}
      onPointerCancel={() => setHeld(false)}
    >
      <div className="flex gap-1">
        {STORIES.map((s, i) => (
          <span key={s.author} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
            {i < index && <span className="block h-full w-full bg-white" />}
            {i === index && (
              <span
                key={index}
                className={`${styles.bar} block h-full bg-white`}
                style={{ animationDuration: `${STORY_SECONDS}s`, animationPlayState: play ? "running" : "paused" }}
                onAnimationEnd={() => go(1)}
              />
            )}
          </span>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-[10.5px] font-bold tracking-wide text-[#2b2870]">{story.avatar}</span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-semibold leading-tight">{story.author}</span>
          <span className="block truncate text-[11px] leading-tight text-white/65">{story.role}</span>
        </span>
      </div>
      <div key={index} className={`${styles.storyIn} flex flex-1 flex-col justify-center`} aria-live="polite">
        <span aria-hidden="true" className="font-serif-premium text-[64px] leading-[0.6] text-[#8f95ec]">&ldquo;</span>
        <p className="mt-1 font-serif-premium text-[25px] leading-[1.14] tracking-[-0.005em] md:text-[28px]">{story.pull}</p>
      </div>
      <div className="flex items-center justify-between text-[11px] text-white/60">
        <span className="flex items-center gap-1.5">
          <img src="/logo-icon-light-144.webp" alt="" width={18} height={18} className="h-[18px] w-[18px] rounded-full" />
          splitease
        </span>
        <span className="font-mono tracking-[0.14em]">{index + 1} / {STORIES.length}</span>
      </div>
      <button type="button" aria-label="Previous quote" onClick={() => go(-1)} className="absolute inset-y-0 left-0 w-[34%]" />
      <button type="button" aria-label="Next quote" onClick={() => go(1)} className="absolute inset-y-0 right-0 w-[66%]" />
    </div>
  );
}

// A real customer's video, full screen, with play / pause and sound.
function VideoStory({ near, running }) {
  const [paused, setPaused] = useState(true);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef(null);
  const userPaused = useRef(false);
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !near) return;
    if (running && !userPaused.current) v.play().catch(() => { v.muted = true; setMuted(true); v.play().catch(() => {}); });
    else if (!running) v.pause();
  }, [near, running]);
  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { userPaused.current = false; v.play().catch(() => {}); }
    else { userPaused.current = true; v.pause(); }
  };
  const toggleSound = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted && v.paused) { userPaused.current = false; v.play().catch(() => {}); }
  };
  return (
    <div className="absolute inset-0 cursor-pointer bg-[#14142b]" onClick={toggle}>
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
        muted={muted}
        playsInline
        loop
        preload={near ? "metadata" : "none"}
        poster={TESTIMONIAL_VIDEO.poster}
        src={near ? TESTIMONIAL_VIDEO.src : undefined}
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
        aria-label={`Video from ${TESTIMONIAL_VIDEO.name}`}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/50 to-transparent px-5 pb-8 pt-12 text-white">
        <span className="block text-[13px] font-semibold leading-tight">{TESTIMONIAL_VIDEO.name}</span>
        {TESTIMONIAL_VIDEO.role && <span className="block text-[11px] leading-tight text-white/75">{TESTIMONIAL_VIDEO.role}</span>}
      </div>
      <div className="absolute inset-x-0 bottom-7 z-10 flex justify-center gap-2.5" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={toggle} aria-label={paused ? "Play" : "Pause"} className={CONTROL}>
          {paused ? <Play className="ml-0.5 h-[17px] w-[17px]" fill="currentColor" strokeWidth={0} /> : <Pause className="h-[17px] w-[17px]" fill="currentColor" strokeWidth={0} />}
        </button>
        <button type="button" onClick={toggleSound} aria-label={muted ? "Turn sound on" : "Turn sound off"} className={CONTROL}>
          {muted ? <VolumeX className="h-[17px] w-[17px]" /> : <Volume2 className="h-[17px] w-[17px]" />}
        </button>
      </div>
    </div>
  );
}

export default function TestimonialsSection() {
  const [near, setNear] = useState(false);
  const [running, setRunning] = useState(false);
  const sectionRef = useRef(null);
  const phoneRef = useRef(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Stories and video run only while the phone is on screen.
  useEffect(() => {
    const el = phoneRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(([e]) => setRunning(!reduce && e.intersectionRatio >= 0.5), { threshold: [0, 0.5] });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const half = Math.ceil(TESTIMONIALS.length / 2);

  return (
    <section ref={sectionRef} className="landing-keep-dark relative w-full overflow-hidden bg-white py-16 text-[#14142b] sm:py-24">
      <header className="mx-auto max-w-3xl px-4 text-center">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#5259bc]">From the community</p>
        <h2 className="mt-4 font-serif-premium text-[2.5rem] font-normal leading-[1.02] tracking-[-0.01em] sm:text-[3.5rem] lg:text-[4rem]">
          Loved by groups <i className="text-[#2b2870]">and travelers.</i>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-[15px] text-[#5b5b72] sm:text-base">
          See how SplitEase is turning complex vacation balances into stress-free group settlements.
        </p>
      </header>

      <div className="relative mt-12 sm:mt-16">
        {/* The phone: frame, side buttons, camera */}
        <div ref={phoneRef} className="relative z-10 mx-auto w-[248px] md:w-[292px]">
          <span aria-hidden="true" className="absolute -left-[3px] top-[22%] h-9 w-[3px] rounded-l bg-[#14142b]" />
          <span aria-hidden="true" className="absolute -left-[3px] top-[33%] h-14 w-[3px] rounded-l bg-[#14142b]" />
          <span aria-hidden="true" className="absolute -right-[3px] top-[28%] h-16 w-[3px] rounded-r bg-[#14142b]" />
          {/* Metal edge (two rings), black bezel, then the screen */}
          <div className="rounded-[46px] bg-[#0c0c1c] p-[10px] shadow-[0_0_0_1px_#0c0c1c,0_0_0_3px_#3b3b5e,0_0_0_4px_#14142b,inset_0_0_0_1.5px_#2a2a48,0_50px_90px_-40px_rgba(20,20,43,.7),0_18px_36px_-18px_rgba(43,40,112,.45)]">
            <div className="relative aspect-[9/19] overflow-hidden rounded-[36px] bg-[#2b2870]">
              {TESTIMONIAL_VIDEO ? <VideoStory near={near} running={running} /> : <Stories running={running} />}
              {/* Status bar: time, camera island, signal / wifi / battery */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 flex h-10 items-center justify-between px-5 text-white">
                <span className="text-[12px] font-semibold tracking-tight">9:41</span>
                <span className="flex items-center gap-1">
                  <Signal className="h-[13px] w-[13px]" strokeWidth={2.6} />
                  <Wifi className="h-[13px] w-[13px]" strokeWidth={2.6} />
                  <BatteryFull className="h-[17px] w-[17px]" strokeWidth={2} />
                </span>
              </div>
              <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[9px] flex h-[22px] w-[76px] -translate-x-1/2 items-center justify-end rounded-full bg-[#07070f] pr-[7px] shadow-[inset_0_0_0_1px_rgba(255,255,255,.06)]">
                {/* Camera lens: dark glass, blue ring, a small light spot */}
                <span className="relative block h-[10px] w-[10px] rounded-full bg-[#10102a] shadow-[inset_0_0_0_1.5px_#23235a,0_0_0_1px_#000]">
                  <span className="absolute left-[2.5px] top-[2.5px] h-[2.5px] w-[2.5px] rounded-full bg-[#7f86e8]" />
                </span>
              </span>
              {/* Home bar */}
              <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-1/2 h-1 w-[34%] -translate-x-1/2 rounded-full bg-white/55" />
            </div>
          </div>
        </div>

        {/* The quotes: under the phone on small screens, behind it from 768px */}
        <div className={`${styles.rows} mt-10 flex flex-col gap-5 py-6 md:absolute md:inset-x-0 md:top-1/2 md:mt-0 md:-translate-y-1/2`}>
          <Row items={TESTIMONIALS.slice(0, half)} />
          <Row items={TESTIMONIALS.slice(half)} reverse />
        </div>
      </div>
    </section>
  );
}
