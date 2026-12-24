import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

function buildCspHeader(): string {
  const s3PublicOrigin = (() => {
    const raw = process.env.S3_PUBLIC_URL?.trim();
    if (!raw) return "";
    try {
      return ` ${new URL(raw).origin}`;
    } catch {
      return "";
    }
  })();

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    `img-src 'self' data: blob: https:${s3PublicOrigin}`,
    "font-src 'self' data:",
    // Next.js App Router memerlukan 'unsafe-inline' tanpa nonce dinamis
    "style-src 'self' 'unsafe-inline'",
    isProduction
      ? "script-src 'self' 'unsafe-inline'"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    isProduction ? "connect-src 'self'" : "connect-src 'self' ws: wss:",
    ...(isProduction ? ["upgrade-insecure-requests"] : []),
  ];

  return directives.join("; ");
}

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  { key: "Content-Security-Policy", value: buildCspHeader() },
  ...(isProduction
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["sharp", "nodemailer"],
  ...(!isProduction
    ? {
        experimental: {
          agentFeedback: true,
        },
      }
    : {}),
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
