const siteUrl = process.env.NEXT_PUBLIC_APP_URL || "https://splitease.tech";

export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Signed-in pages are not blocked here: a crawler has to be able to open
      // them to see the noindex header set in next.config.ts.
      disallow: ["/api/"],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
