import type { NextConfig } from "next";

// Pages also get a Content-Security-Policy, from scripts/csp.mjs.
const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    root: process.cwd(),
    // `import text from "./file.json?raw"` gives the file as a string
    rules: { "*.json": { condition: { query: "?raw" }, type: "text" } },
  },
  // the address people guess, or are told
  async redirects() {
    return [
      { source: "/resume", destination: "/resume.pdf", permanent: false },
    ];
  },
  // Only responses the Worker gives pass through here. Files in public/ and
  // /_next/static are served by the Workers asset layer before Next runs, so
  // their headers (these, plus the cache rules) live in public/_headers.
  // tests/headers.test.ts fails when the two lists differ.
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
