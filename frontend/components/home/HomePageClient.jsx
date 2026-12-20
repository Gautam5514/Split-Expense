"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useAuth } from "@/context/AuthContext";
import { captureReferralFromLocation } from "@/lib/referral";

// Above-the-fold: load eagerly so the hero paints immediately.
import HeroSection from "@/components/home/HeroSection";
import SmoothScroll from "@/components/SmoothScroll";
import SearchIntentSection from "@/components/home/SearchIntentSection";

// Keep separate chunks while rendering each section at its natural height.
// Viewport-sized lazy placeholders can leave empty screens during loading.
const WalkthroughVideoSection = dynamic(() => import("@/components/home/WalkthroughVideoSection"));
const ShowcaseSection = dynamic(() => import("@/components/ShowcaseSection"));
const IntelligenceSection = dynamic(() => import("@/components/home/IntelligenceSection"));
const AutopilotSection = dynamic(() => import("@/components/home/AutopilotSection"));
const BentoSection = dynamic(() => import("@/components/home/BentoSection"));
const HowItWorksSection = dynamic(() => import("@/components/home/HowItWorksSection"));
const FeatureMindMap = dynamic(() => import("@/components/home/FeatureMindMap"));
const FeaturesSection = dynamic(() => import("@/components/home/FeaturesSection"));
const TestimonialsSection = dynamic(() => import("@/components/home/TestimonialsSection"));
const Footer = dynamic(() => import("@/components/Footer"));

export default function HomePageClient() {
  const { token } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (token) {
      router.replace("/users");
    }
  }, [token, router]);

  // Capture ?ref=CODE for attribution at first-ever signup.
  useEffect(() => {
    captureReferralFromLocation();
  }, []);

  if (token) return null;

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-background font-sans text-foreground selection:bg-primary selection:text-primary-foreground">
      <SmoothScroll />

      {/* Above the fold — eager */}
      <HeroSection />
      <WalkthroughVideoSection />

      {/* Below the fold — no empty viewport-sized placeholders */}
      <ShowcaseSection />
      <IntelligenceSection />
      <AutopilotSection />
      <BentoSection />
      <HowItWorksSection />
      <FeatureMindMap />
      <FeaturesSection />
      <TestimonialsSection />
      <SearchIntentSection />
      <Footer />
    </div>
  );
}
