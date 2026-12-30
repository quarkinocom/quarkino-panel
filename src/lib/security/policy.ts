/**
 * The panel's security headers, as plain functions.
 *
 * Everything that can be wrong about a policy is here rather than in
 * `src/proxy.ts` or `next.config.ts`, so `tests/lib/security-policy.test.ts`
 * can hold it without a server: which sources each directive admits, that
 * production carries no `'unsafe-eval'`, that a fork's additions are added and
 * never substituted, and that the one inline script is allowed by its hash.
 *
 * It imports nothing from React and nothing with an `@/` alias, because both
 * `src/proxy.ts` and `next.config.ts` import it, and `next.config.ts` is loaded
 * before any alias exists.
 */
import { createHash, randomBytes } from "node:crypto";

import type { SecurityConfig } from "../../config/security.ts";
import { themeInitScript } from "../../context/theme-init.ts";

/** A fresh nonce: 128 random bits, base64. One per HTML response. */
export function createNonce(): string {
  return randomBytes(16).toString("base64");
}

/** A CSP hash source for an inline script's exact text. */
export function sha256Source(text: string): string {
  return `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;
}

/** Computed once: the script's text is a constant, so its hash is one too. */
const THEME_SCRIPT_HASH = sha256Source(themeInitScript);

/** An absolute URL's origin, or nothing for anything that is not one. */
export function originOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.origin : undefined;
  } catch {
    return undefined;
  }
}

export interface PolicyInput {
  nonce: string;
  /** `next dev`: React needs `'unsafe-eval'` to rebuild server stacks in the browser. */
  development: boolean;
  /**
   * The backend's origin as a browser reaches it: `API_PUBLIC_URL`, or
   * `API_BASE_URL` without one. Absent when no backend is configured.
   */
  backendOrigin?: string;
  /** The branding endpoint's origin, from `BRANDING_CONFIG_URL`. */
  brandingOrigin?: string;
  config: SecurityConfig;
}

/**
 * The `Content-Security-Policy` for one HTML response.
 *
 * Each directive, and why it admits what it does:
 *
 * - **`script-src`**: the request's nonce, which Next stamps on every script
 *   it writes; the one inline script by hash; and `'strict-dynamic'`, so a
 *   chunk a nonced script loads is trusted and **`'self'` is not** — every
 *   response under `/api/backend/…` is on this origin, and some of what a
 *   backend serves there is somebody's upload, so "same origin" is not the
 *   same as "ours". No `'unsafe-inline'`; `'unsafe-eval'` only under `next
 *   dev`.
 * - **`style-src`**: the nonce, for every `<style>` element — the branding
 *   block, Next's own, and the ones ApexCharts, Tiptap, Radix, `input-otp` and
 *   FullCalendar write at runtime, each of which is handed it. (`next dev`
 *   gets `'unsafe-inline'` instead; see the directive.) **`style-src-attr
 *   'unsafe-inline'`** for `style="…"`, which React writes on server-rendered
 *   elements and no nonce can reach. An attribute cannot hold a selector, so it
 *   cannot do the attribute-selector exfiltration a `<style>` element can.
 * - **`img-src`**: this origin, `data:` and `blob:` (a chosen file's preview),
 *   the backend's origin (it serves the media), the branding endpoint's (it
 *   hosts the logo), and the fork's list.
 * - **`font-src`**: this origin — both faces are vendored — and `data:`,
 *   because FullCalendar ships its icon font inline.
 * - **`connect-src`**: this origin only. Every data request goes through
 *   `/api/backend/…`, so the browser never talks to the backend.
 * - **`worker-src`**: this origin, for the one worker that shows a push. Named
 *   because it falls back to `script-src`, where `'strict-dynamic'` sets `'self'`
 *   aside; starting a worker still takes a script that policy let run.
 * - **`frame-ancestors`**: `'none'` unless a fork lists who may frame it.
 * - **`object-src 'none'`**, **`base-uri 'self'`**, **`form-action 'self'`**:
 *   no plugins, no `<base>` that rewrites every relative URL, and no form that
 *   posts an operator's input to somebody else.
 *
 * No `upgrade-insecure-requests`: a production build served over plain HTTP —
 * every gate here, and a fork's first `next start` — would have each of its own
 * subresources upgraded to an HTTPS port nothing listens on. HSTS is the
 * answer to that question on a deployment that has TLS.
 */
export function contentSecurityPolicy(input: PolicyInput): string {
  const { nonce, development, backendOrigin, brandingOrigin, config } = input;
  const optional = (...sources: (string | undefined)[]) =>
    sources.filter((s): s is string => Boolean(s));

  const directives: [string, readonly string[]][] = [
    ["default-src", ["'self'"]],
    [
      "script-src",
      [
        `'nonce-${nonce}'`,
        THEME_SCRIPT_HASH,
        "'strict-dynamic'",
        ...(development ? ["'unsafe-eval'"] : []),
      ],
    ],
    // `next dev` injects CSS from JavaScript for hot reloading and stamps no
    // nonce on it, which is why Next's own guide gives dev `'unsafe-inline'`
    // here. The nonce has to be *absent* for that to work: a browser that sees
    // a nonce in the directive ignores `'unsafe-inline'` beside it.
    ["style-src", development ? ["'self'", "'unsafe-inline'"] : ["'self'", `'nonce-${nonce}'`]],
    ["style-src-attr", ["'unsafe-inline'"]],
    [
      "img-src",
      ["'self'", "data:", "blob:", ...optional(backendOrigin, brandingOrigin), ...config.imgSrc],
    ],
    ["media-src", ["'self'", "blob:", ...optional(backendOrigin), ...config.mediaSrc]],
    ["font-src", ["'self'", "data:"]],
    // `next dev` reloads over a WebSocket on its own origin, which some
    // browsers do not count as `'self'`.
    ["connect-src", ["'self'", ...(development ? ["ws:"] : []), ...config.connectSrc]],
    ["worker-src", ["'self'"]],
    ["frame-src", config.frameSrc.length ? config.frameSrc : ["'none'"]],
    ["frame-ancestors", config.frameAncestors.length ? config.frameAncestors : ["'none'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
  ];

  return directives
    .map(([name, sources]) => `${name} ${[...new Set(sources)].join(" ")}`)
    .join("; ");
}

/**
 * The headers every response carries, HTML or not.
 *
 * They go through `next.config.ts` rather than the proxy because the proxy
 * never sees a static asset, and `nosniff` matters most on exactly those: it is
 * what stops a browser running a file as script because it looked like one.
 */
export function staticSecurityHeaders(options: {
  production: boolean;
  config: SecurityConfig;
}): { key: string; value: string }[] {
  const { production, config } = options;
  const headers = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Only features a browser recognises: an unknown name is a console error
    // in Chromium, and the console is a gate here.
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    },
    // A window this panel opens cannot reach back into it, and it cannot reach
    // into one. Not COEP: that would need every embed and every backend image
    // to send CORP, and nothing here needs `SharedArrayBuffer`.
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];

  // The old header, for the browsers that predate `frame-ancestors`. Only when
  // the answer is "nobody": it has no way to say "these origins", and a
  // browser that reads both lets `frame-ancestors` win anyway.
  if (config.frameAncestors.length === 0) {
    headers.push({ key: "X-Frame-Options", value: "DENY" });
  }

  if (production) {
    headers.push({
      key: "Strict-Transport-Security",
      value: `max-age=${config.hsts.maxAge}${config.hsts.includeSubDomains ? "; includeSubDomains" : ""}`,
    });
  }
  return headers;
}

/**
 * A JSON response's own policy: nothing may run, and nothing may frame it.
 *
 * An API response opened directly in a tab is a document too. It should never
 * be one that loads anything.
 */
export const API_CONTENT_SECURITY_POLICY = "default-src 'none'; frame-ancestors 'none'";
