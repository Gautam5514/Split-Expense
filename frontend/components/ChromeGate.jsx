"use client";

import { usePathname } from "next/navigation";

/**
 * Hides global "chrome" (navbar, footer, cursor, prompts) on routes that should
 * render full-bleed. Add paths to the list below.
 *
 * Every other route renders children exactly as before.
 */
const CHROMELESS_ROUTES = ["/rewind"];

export default function ChromeGate({ children }) {
  const pathname = usePathname();
  const hidden = CHROMELESS_ROUTES.some(
    (route) => pathname === route || pathname?.startsWith(`${route}/`),
  );
  if (hidden) return null;
  return <>{children}</>;
}
