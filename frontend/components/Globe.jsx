"use client";

import { useEffect, useRef } from "react";
import { mountGlobe, RADIUS } from "./globeEngine";

/**
 * World globe behind the feature cards. The sphere is plain CSS, painted once;
 * the canvas on top draws the land, routes and place names (globeEngine.js).
 * Colours are pre-invert, see globeEngine.js.
 */
export default function Globe({ scrollProgress }) {
  const canvasRef = useRef(null);

  useEffect(
    () => mountGlobe(canvasRef.current, () => scrollProgress.get()),
    [scrollProgress]
  );

  return (
    <div aria-hidden className="relative" style={{ width: "min(105vh, 900px)", aspectRatio: "1" }}>
      <div
        className="absolute rounded-full"
        style={{
          inset: `${(0.5 - RADIUS) * 100}%`,
          background:
            "radial-gradient(circle at 36% 28%, #04051a 0%, #090c24 48%, #11153a 78%, #1c214e 100%)",
          boxShadow:
            "inset 0 0 0 1px rgba(104,120,255,0.28), 0 40px 110px -20px rgba(104,120,255,0.34)",
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </div>
  );
}
