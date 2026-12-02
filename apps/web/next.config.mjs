import { fileURLToPath } from "url";
import path from "path";
import envPkg from "@next/env";

const { loadEnvConfig } = envPkg;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(__dirname, "../..");

// Monorepo: load the repository root .env so NEXT_PUBLIC_* matches API_PORT/CORS_ORIGIN.
loadEnvConfig(repoRoot);

const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3003").origin;
// WHY: in development "localhost" and "127.0.0.1" are the same API, but CSP
// treats them as different origins. Allow both so a page compiled with either
// name can still reach the local API.
const loopbackTwin = (() => {
  if (process.env.NODE_ENV === "production") return "";
  const url = new URL(apiOrigin);
  if (url.hostname === "localhost") url.hostname = "127.0.0.1";
  else if (url.hostname === "127.0.0.1") url.hostname = "localhost";
  else return "";
  return ` ${url.origin}`;
})();
const developmentSockets = process.env.NODE_ENV === "production" ? "" : " ws://127.0.0.1:* ws://localhost:*";
const developmentEval = process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'";
const cloudflareInsights = "https://static.cloudflareinsights.com";
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  `connect-src 'self' ${apiOrigin}${loopbackTwin} https://cloudflareinsights.com${developmentSockets}`,
  "font-src 'self' data:",
  "form-action 'self'",
  "frame-ancestors 'none'",
  `img-src 'self' data: blob: https: ${apiOrigin}${loopbackTwin}`,
  "object-src 'none'",
  `script-src 'self' 'unsafe-inline' ${cloudflareInsights}${developmentEval}`,
  "style-src 'self' 'unsafe-inline'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  outputFileTracingRoot: path.join(__dirname, "../../"),
  transpilePackages: ["@nnact/shared"],
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
      ],
    }];
  },
  webpack(config) {
    // Shared source uses NodeNext-compatible `.js` specifiers so the API can
    // execute emitted ESM. During the Next source build, map those specifiers
    // back to their TypeScript source modules.
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      ".js": [".ts", ".tsx", ".js"],
      ".mjs": [".mts", ".mjs"],
      ".cjs": [".cts", ".cjs"],
    };
    return config;
  },
};
export default nextConfig;
