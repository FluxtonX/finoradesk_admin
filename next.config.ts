import type { NextConfig } from "next";
// Content-Security-Policy without nonces keeps static pages static (Next.js CSP guide).
// Browser network access is limited to this app and the configured Supabase project.
function contentSecurityPolicy() {
  const dev = process.env.NODE_ENV === "development";
  const connect = ["'self'"];
  try {
    const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    connect.push(supabase.origin);
    if (supabase.protocol === "https:") connect.push(`wss://${supabase.host}`);
  } catch {
    /* Supabase not configured: the app shows its setup state. */
  }
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src ${connect.join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  turbopack: { root: process.cwd() },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(),
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};
export default config;
