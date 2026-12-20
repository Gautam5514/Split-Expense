// One place that builds the search + social metadata for a marketing page, so
// every page gets its own title, description and canonical URL. A page without
// these inherits the homepage's from app/layout.jsx and looks like a duplicate.

export const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://splitease.tech";

export function pageMetadata({ path, title, description }) {
  const url = `${SITE_URL}${path}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: "SplitEase",
      images: [{ url: "/logo.png", width: 1024, height: 1024, alt: "SplitEase" }],
    },
  };
}
