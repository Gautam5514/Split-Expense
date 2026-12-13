import "./globals.css";
import { Inter, Satisfy, Bricolage_Grotesque, Instrument_Serif, Caveat, Josefin_Sans } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import { Toaster } from "react-hot-toast";
import Navbar from "@/components/Navbar";
import MainWrapper from "@/components/MainWrapper";
import AppFooter from "@/components/AppFooter";
import { NotificationProvider } from "@/context/NotificationContext";
import { ThemeProvider } from "@/context/ThemeContext";
import CustomCursor from "@/components/CustomCursor";
import InstallPrompt from "@/components/InstallPrompt";
import ProductHuntBanner from "@/components/ProductHuntBanner";
import LandingThemeSync from "@/components/LandingThemeSync";
import AppThemeGate from "@/components/AppThemeGate";
import AppFontGate from "@/components/AppFontGate";
import ErrorBoundary from "@/components/ErrorBoundary";
import ChromeGate from "@/components/ChromeGate";
import MarketingScrollProgress from "@/components/MarketingScrollProgress";
import AppSidebar from "@/components/AppSidebar";
import AutopilotWidget from "@/components/autopilot/AutopilotWidget";
import AutopilotLaunch from "@/components/autopilot/AutopilotLaunch";
import DesktopAppNavbar from "@/components/DesktopAppNavbar";
import { SidebarProvider } from "@/context/SidebarContext";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  variable: "--font-inter",
  display: "swap",
});

// Cursive display font used for the user's greeting name.
const satisfy = Satisfy({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-satisfy",
  display: "swap",
});

// Bold/heading font for every logged-in app surface (see .app-shell in
// globals.css) - kept off the logged-out landing page entirely.
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["200", "300", "400", "500", "600", "700", "800"],
  variable: "--font-bricolage",
  display: "swap",
});

// Self-hosted replacements for the old render-blocking Google Fonts @import
// in globals.css (only the families actually referenced by the UI).
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-caveat",
  display: "swap",
});

const josefin = Josefin_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-josefin",
  display: "swap",
});

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://splitease.tech"),
  title: {
    default: "SplitEase: Group, Trip & Flat Expense Manager | Founded by Gautam Pandit",
    template: "%s | SplitEase",
  },
  description:
    "Split trip costs, household bills and group expenses with SplitEase (splitease.tech). Created by Gautam Pandit to simplify shared finances with zero paywalls, receipt OCR, and AI settlements.",
  keywords: [
    "SplitEase", "splitease.tech", "SplitEase app",
    "Gautam Pandit", "Gautam Pandit SplitEase", "Gautam Pandit founder", "who built SplitEase", "who created SplitEase", "SplitEase developer",
    "expense splitter", "split bills", "group expenses", "travel expense tracker",
    "bill splitting app", "trip expense manager", "flat expense manager",
    "roommate expense tracker", "travel expense splitter", "settle up", "shared expenses", "splitwise alternative",
  ],
  authors: [{ name: "Gautam Pandit", url: "https://splitease.tech/about" }, { name: "SplitEase" }],
  creator: "Gautam Pandit",
  publisher: "SplitEase",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  manifest: "/manifest.json",
  applicationName: "SplitEase",
  appleWebApp: {
    capable: true,
    title: "SplitEase",
    statusBarStyle: "black-translucent",
  },
  openGraph: {
    type: "website",
    url: "/",
    title: "SplitEase: Group, Trip & Flat Expense Manager | Gautam Pandit",
    description:
      "Split trip costs, household bills and group expenses. Created by Gautam Pandit to simplify shared finances with zero paywalls.",
    siteName: "SplitEase",
    images: [{ url: "/logo.png", width: 1024, height: 1024, alt: "SplitEase by Gautam Pandit" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "SplitEase: Group, Trip & Flat Expense Manager | Gautam Pandit",
    description: "The simple way to split travel, roommate and group expenses, created by Gautam Pandit.",
    images: ["/logo.png"],
    creator: "@Gautamp5514",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }) {
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "https://splitease.tech";
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: "SplitEase",
        alternateName: ["Split Ease", "SplitEase App", "splitease.tech"],
        description: "Group, trip and shared household expense manager built by Gautam Pandit.",
        publisher: { "@id": `${siteUrl}/#organization` },
      },
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: "SplitEase",
        url: siteUrl,
        logo: `${siteUrl}/logo-icon.png`,
        founder: { "@id": `${siteUrl}/#gautam-pandit` },
        foundingDate: "2026",
        sameAs: [
          "https://github.com/Gautam5514",
          "https://x.com/Gautamp5514",
          "https://www.linkedin.com/in/gautam-pandit-4b185224b/",
          "https://www.instagram.com/gautamp5514/",
        ],
      },
      {
        "@type": "Person",
        "@id": `${siteUrl}/#gautam-pandit`,
        name: "Gautam Pandit",
        alternateName: ["Gautam Pandit SplitEase", "Gautam Pandit Founder"],
        jobTitle: "Founder & Lead Software Engineer",
        worksFor: { "@id": `${siteUrl}/#organization` },
        url: `${siteUrl}/about`,
        image: `${siteUrl}/blog/gautam-pandit-portrait.png`,
        description: "Gautam Pandit is the founder, creator, and lead developer of SplitEase (splitease.tech) — a smart group expense-splitting platform.",
        sameAs: [
          "https://github.com/Gautam5514",
          "https://x.com/Gautamp5514",
          "https://www.linkedin.com/in/gautam-pandit-4b185224b/",
          "https://www.instagram.com/gautamp5514/",
        ],
        knowsAbout: [
          "Software Engineering",
          "Expense Splitting Algorithms",
          "Fintech Applications",
          "System Architecture",
          "SplitEase",
        ],
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${siteUrl}/#app`,
        name: "SplitEase",
        url: siteUrl,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web, Android, iOS",
        author: { "@id": `${siteUrl}/#gautam-pandit` },
        description: "SplitEase helps friends, travellers, roommates and groups track shared expenses, calculate balances, scan receipts with OCR, and settle up.",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        featureList: [
          "Group expense splitting",
          "Trip expense management",
          "Roommate and flat expense tracking",
          "AI OCR Receipt scanning",
          "Live balance tracking",
          "AI Financial Assistant",
          "Minimum payment debt simplification",
        ],
      },
    ],
  };

  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${satisfy.variable} ${bricolage.variable} ${instrumentSerif.variable} ${caveat.variable} ${josefin.variable}`}>
      <head>
        {/* theme-color matches manifest.json theme_color exactly */}
        <meta name="theme-color" content="#0891B2" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-screen bg-background text-foreground transition-colors duration-300">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        {/* Inline script to apply dark/light class (and the saved accent theme,
            see ThemeContext) before first paint - prevents flash */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');var d=window.matchMedia('(prefers-color-scheme: dark)').matches;if(t==='dark'||(!t&&d)){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}if(localStorage.getItem('appMono')==='1'){document.documentElement.classList.add('app-mono');}}catch(e){}var lp=location.pathname,la=false;try{la=localStorage.getItem('seAuthHint')==='1';}catch(e){}if(lp==='/'||(!la&&/^\\/(what-we-offer|blog|features|login|register|reset-password|mcp|about|careers|contact|cookies|legal|mobile-app|privacy|security|solutions|terms|how-it-works|platforms|downloadapp|help-center|helps)(\\/|$)/.test(lp))){document.documentElement.classList.add('landing-light','landing-indigo');}try{var a=JSON.parse(localStorage.getItem('seAccent')),h=/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i,r=document.documentElement;if(a&&typeof a.key==='string'&&a.key&&h.test(a.light)&&h.test(a.dark)){r.style.setProperty('--se-accent-light',a.light);r.style.setProperty('--se-accent-dark',a.dark);r.setAttribute('data-accent',a.key);}}catch(e){}})();`,
          }}
        />
        <ErrorBoundary>
          <ThemeProvider>
            <AuthProvider>
              <NotificationProvider>
                <SidebarProvider>
                <AppThemeGate />
                <AppFontGate />
                <ChromeGate>
                  <Navbar />
                  <AppSidebar />
                  <DesktopAppNavbar />
                </ChromeGate>
                <Toaster
                  position="top-right"
                  gutter={10}
                  toastOptions={{
                    // Per-type classes are applied per call in lib/toast.js so
                    // custom toasts (the notification popup) stay unstyled.
                    duration: 3500,
                    success: {
                      duration: 3000,
                      iconTheme: { primary: "#10B981", secondary: "#FFFFFF" },
                    },
                    error: {
                      duration: 4500,
                      iconTheme: { primary: "#E5484D", secondary: "#FFFFFF" },
                    },
                    loading: {
                      iconTheme: { primary: "#0891B2", secondary: "#E4E9F0" },
                    },
                  }}
                />
                <LandingThemeSync />
                <MainWrapper>
                  {children}
                </MainWrapper>
                <ChromeGate>
                  <AppFooter />
                  <CustomCursor />
                  <MarketingScrollProgress />
                  <InstallPrompt />
                  <ProductHuntBanner />
                </ChromeGate>
                <AutopilotWidget />
                <AutopilotLaunch />
                </SidebarProvider>
              </NotificationProvider>
            </AuthProvider>
          </ThemeProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
