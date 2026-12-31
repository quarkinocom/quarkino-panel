import { readFileSync } from "node:fs";

import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

import { indexableRoutes } from "./src/config/indexing.ts";
import { securityConfig } from "./src/config/security.ts";
import { API_CONTENT_SECURITY_POLICY, staticSecurityHeaders } from "./src/lib/security/policy.ts";
import { robotsHeaders } from "./src/lib/security/robots.ts";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  /**
   * A runtime image that carries only what it runs.
   *
   * Next traces the modules each route actually reaches and writes a
   * self-contained server to `.next/standalone`, so the Docker image needs no
   * `node_modules` at all. Copying the whole tree instead is the thing every
   * project regrets: it works, and then the image is 1.2 GB and the deploy is
   * slow forever.
   */
  output: "standalone",

  experimental: {
    /**
     * Cut for somebody who stays. The defaults suppose a visitor who loads one
     * page and leaves, so they copy what pages share into each page's own file
     * to save a request. An operator opens the panel in the morning and walks
     * through it all day: what two screens share is worth keeping apart and
     * loading once. A screen is some 15 KB before compression, which the default
     * `minChunkSize` of 20 KB always merged with a copy of something shared.
     */
    turbopackChunking: {
      firstPageLoadPriority: 0.1,
      minChunkSize: 8_000,
      maxMergeChunkSize: 30_000,
    },
  },

  /** Advertising the framework tells an attacker which advisories to read. */
  poweredByHeader: false,

  /**
   * Which build an error report came from. `BUILD_VERSION` when the
   * pipeline sets one (a commit, a tag), and the package's version otherwise,
   * so a report is never unattributed. Inlined at build time, which is when
   * the answer is known.
   */
  env: {
    NEXT_PUBLIC_BUILD_VERSION:
      process.env.BUILD_VERSION ||
      (
        JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
          version: string;
        }
      ).version,
  },

  /**
   * No source maps are served, and that is decided rather than defaulted
   *. A map served beside the bundle hands anybody who opens the panel
   * its source, comments included. A fork that wants readable stacks from its
   * tracker uploads the maps to the tracker at build time, which is what those
   * tools' build plugins do. It does not publish them.
   */
  productionBrowserSourceMaps: false,

  /** The stocktakes have an item of their own in the menu, and once were under the inventory. */
  async redirects() {
    return [
      {
        source: "/commerce/inventory/stocktakes/:path*",
        destination: "/commerce/stocktakes/:path*",
        permanent: true,
      },
    ];
  },

  /**
   * The headers that do not change per request.
   *
   * The page policy is **not** here: it carries a nonce, so `src/proxy.ts`
   * writes it per response. Two policies on one response would both be
   * enforced, and a static one here would refuse every script the nonce was
   * meant to admit.
   */
  async headers() {
    return [
      {
        source: "/:path*",
        headers: staticSecurityHeaders({
          production: process.env.NODE_ENV === "production",
          config: securityConfig,
        }),
      },
      {
        source: "/api/:path*",
        headers: [{ key: "Content-Security-Policy", value: API_CONTENT_SECURITY_POLICY }],
      },
      {
        // `public/images` — the brand mark, the logo, the catalogue's
        // pictures. Next serves them `max-age=0`, so every navigation
        // revalidated the logo. Their names carry no hash, so not immutable:
        // an hour fresh, and a day more served stale while it revalidates,
        // which is how long a fork's new logo can take to reach a browser that
        // already had the old one.
        source: "/images/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" },
        ],
      },
      /**
       * Nothing here belongs in a search index: every response, page,
       * JSON or image, signed in or out. A header rather than a `<meta>`, so
       * one mechanism covers what has no `<head>`, and a fork opting a route in
       * changes one thing. **Order matters**: when two entries set one key, the
       * later wins (Next's documented rule), so the routes
       * `src/config/indexing.ts` names come last and replace the refusal.
       */
      ...robotsHeaders(indexableRoutes),
    ];
  },
};

export default withNextIntl(nextConfig);
