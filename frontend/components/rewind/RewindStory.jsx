"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { fetchYearReview } from "@/lib/rewind";
import RewindShareSheet from "./RewindShareSheet";

/*
 * Full-screen year-end story. The story itself is public/rewind/player.html,
 * the same file the mobile app opens; this page gives it the person's numbers
 * and handles closing and sharing.
 */
export default function RewindStory() {
  const router = useRouter();
  const { token, loading } = useAuth();
  const frame = useRef(null);
  const data = useRef(null);
  const [state, setState] = useState("loading"); // loading | play | short | error
  const [picture, setPicture] = useState(null);

  // Called when the numbers arrive and when the story says it's ready: whichever
  // comes second starts it. (It can be ready before this page is listening.)
  const start = useCallback(() => {
    if (data.current)
      frame.current?.contentWindow?.postMessage({ type: "rewind:data", data: data.current }, window.location.origin);
  }, []);

  const load = useCallback(() => {
    setState("loading");
    fetchYearReview()
      .then((review) => {
        // Out of season (2 January to 9 December) an old link just goes Home.
        if (!review.open) return router.replace("/users");
        data.current = review.eligible ? review : null;
        setState(review.eligible ? "play" : "short");
        start();
      })
      .catch(() => setState("error"));
  }, [router, start]);

  useEffect(() => {
    if (!loading && token) load();
  }, [loading, token, load]);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const message = event.data;
      if (message?.type === "rewind:ready") start();
      else if (message?.type === "rewind:close") router.push("/users");
      else if (message?.type === "rewind:share") setPicture(message);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [router, start]);

  const closeSheet = useCallback(() => {
    setPicture(null);
    frame.current?.focus();
  }, []);

  const signedOut = !loading && !token;
  return (
    <div className="fixed inset-0 z-[80] bg-[#17161f] text-white">
      {/* Loaded straight away, so the story starts the moment the numbers arrive. */}
      <iframe
        ref={frame}
        src="/rewind/player.html"
        title="SplitEase Rewind"
        allow="autoplay"
        className={`h-full w-full border-0 ${state === "play" ? "" : "invisible"}`}
      />
      {(state !== "play" || signedOut) && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center" role="status">
          {signedOut ? (
            <Notice title="Log in to see your Rewind" body="It's made from your own bills.">
              <Link href="/login" className={BUTTON}>Log in</Link>
            </Notice>
          ) : state === "short" ? (
            <Notice title="Not enough bills yet" body="Split at least 5 bills in a year and your Rewind will be here in December.">
              <Link href="/users" className={BUTTON}>Back to Home</Link>
            </Notice>
          ) : state === "error" ? (
            <Notice title="Your Rewind didn't load" body="Check your connection and try again.">
              <button type="button" onClick={load} className={BUTTON}>Try again</button>
              <Link href="/users" className="text-sm font-semibold text-white/70 hover:text-white">Back to Home</Link>
            </Notice>
          ) : (
            <p className="text-base font-semibold text-white/80">Rewinding your year...</p>
          )}
        </div>
      )}
      {picture && <RewindShareSheet picture={picture} onClose={closeSheet} />}
    </div>
  );
}

const BUTTON = "inline-flex h-12 items-center justify-center rounded-full bg-white px-7 text-sm font-bold text-[#0e0d14] transition hover:bg-white/90";

function Notice({ title, body, children }) {
  return (
    <div className="flex max-w-sm flex-col items-center gap-4">
      <h1 className="text-2xl font-extrabold">{title}</h1>
      <p className="text-sm leading-6 text-white/70">{body}</p>
      {children}
    </div>
  );
}
