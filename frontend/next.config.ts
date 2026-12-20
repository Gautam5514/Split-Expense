import type { NextConfig } from "next";

// Signed-in, auth and utility pages that should never appear in search results.
const NOINDEX_PATHS = [
  "/admin", "/ai", "/autopilot", "/chat", "/dashboard", "/demo", "/groupchat",
  "/groups", "/helps", "/invite", "/invites", "/join", "/login", "/profile",
  "/register", "/reset-password", "/rewind", "/settings", "/theme", "/users",
];

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "*.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
  async redirects() {
    // The pricing page was replaced by the platforms page.
    return [
      { source: "/pricing", destination: "/platforms", permanent: true },
      // The short link printed on shared Rewind cards.
      { source: "/app", destination: "/downloadapp", permanent: false },
      { source: "/mcp-login", destination: "/mcp", permanent: true },
    ];
  },
  async headers() {
    return [
      ...NOINDEX_PATHS.map((path) => ({
        source: `${path}/:rest*`,
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      })),
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
