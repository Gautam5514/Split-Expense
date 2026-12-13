"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { AUTH_HINT_KEY, wantsLandingLight } from "@/lib/landingTheme";

// Turns the white + indigo landing look on/off as the route and login state
// change. The inline script in app/layout.jsx sets it before first paint; this
// keeps it right after client navigation and once auth has resolved.
export default function LandingThemeSync() {
  const pathname = usePathname();
  const { token, loading } = useAuth();

  useLayoutEffect(() => {
    let loggedIn = !!token;
    if (loading) {
      // Auth not resolved yet: trust the hint from the last visit.
      try { loggedIn = localStorage.getItem(AUTH_HINT_KEY) === "1"; } catch {}
    } else {
      try {
        if (token) localStorage.setItem(AUTH_HINT_KEY, "1");
        else localStorage.removeItem(AUTH_HINT_KEY);
      } catch {}
    }
    const on = wantsLandingLight(pathname, loggedIn);
    const root = document.documentElement;
    root.classList.toggle("landing-light", on);
    root.classList.toggle("landing-indigo", on);
  }, [pathname, token, loading]);

  // Paper tint overlay; only visible while html.landing-light is set.
  return <div className="landing-paper" aria-hidden="true" />;
}
