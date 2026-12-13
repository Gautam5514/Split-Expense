"use client";

import { useLayoutEffect, useState } from "react";

// True while the white + indigo marketing look (html.landing-light) is on.
// Theme-aware pages use it to render their dark design under the page-level
// invert (wrapper class "dark"), so they come out white + indigo like the rest.
export default function useLandingLight() {
  const [on, setOn] = useState(false);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const read = () => setOn(root.classList.contains("landing-light"));
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);
  return on;
}
