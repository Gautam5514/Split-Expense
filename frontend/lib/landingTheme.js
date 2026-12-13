// Pages that use the white + indigo "landing look" (see the end of globals.css).
// The look is an invert filter over the dark marketing design, so only add
// pages here whose own design is dark-only (no theme-aware app UI).
// "/" always gets it; the others only for logged-out visitors, because logged-in
// users see the theme-aware app sidebar/navbar there.
// Keep in sync with the inline script in app/layout.jsx (LANDING_LIGHT_RE).
export const LANDING_LIGHT_RE = /^\/(what-we-offer|blog|features|login|register|reset-password|mcp|about|careers|contact|cookies|legal|mobile-app|privacy|security|solutions|terms|how-it-works|platforms|downloadapp|help-center|helps)(\/|$)/;
export const AUTH_HINT_KEY = "seAuthHint";

export function wantsLandingLight(pathname, loggedIn) {
  if (!pathname) return false;
  if (pathname === "/") return true;
  return !loggedIn && LANDING_LIGHT_RE.test(pathname);
}
