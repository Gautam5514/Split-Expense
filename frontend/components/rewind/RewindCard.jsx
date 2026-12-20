"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { fetchYearReview } from "@/lib/rewind";

const RIBBONS = ["#16d3ee", "#2b6bff", "#8a3dff", "#ff3d8b", "#ffb31f"];

/** "Your 2026 Rewind" on Home. The server decides when it shows and for whom. */
export default function RewindCard() {
  const { token, loading } = useAuth();
  const [year, setYear] = useState(null);

  useEffect(() => {
    if (loading || !token) return;
    let live = true;
    fetchYearReview()
      .then((r) => live && setYear(r.open && r.eligible ? r.year : null))
      .catch(() => {}); // an extra: Home works the same without it
    return () => { live = false; };
  }, [loading, token]);

  if (!year) return null;
  return (
    <Link
      href="/rewind"
      aria-label={`Play your ${year} Rewind`}
      className="group relative flex min-h-36 items-center overflow-hidden rounded-3xl bg-[linear-gradient(90deg,#0e0d14_70%,#ffb31f_70%)] p-6 text-white transition hover:-translate-y-0.5 sm:min-h-44 sm:p-8"
    >
      <svg viewBox="0 0 400 160" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" className="absolute inset-0 h-full w-full">
        {RIBBONS.map((fill, k) => (
          <path key={fill} fill={fill} d={`M${214 + k * 18} 0C${250 + k * 18} 50 ${176 + k * 18} 108 ${206 + k * 18} 160H400V0Z`} />
        ))}
      </svg>
      <div className="relative">
        <p className="text-2xl font-black uppercase leading-[0.95] tracking-tight sm:text-4xl">Your {year}<br />Rewind</p>
        <span className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-[#0e0d14]">
          <Play size={15} fill="currentColor" /> Play it
        </span>
      </div>
      <img src="/rewind/coin.webp" alt="" width="128" height="128" className="absolute right-5 h-24 w-24 transition-transform duration-500 group-hover:rotate-12 sm:right-12 sm:h-32 sm:w-32" />
    </Link>
  );
}
