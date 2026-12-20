/**
 * The header set, held without a server.
 *
 * `e2e/security-headers.spec.ts` reads what the built panel actually sends.
 * This holds the decisions behind it — each directive's sources, what
 * production must never carry, what a fork's configuration may add, and that
 * the one inline script is admitted by the hash of its own text.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import {
  API_CONTENT_SECURITY_POLICY,
  contentSecurityPolicy,
  createNonce,
  originOf,
  sha256Source,
  staticSecurityHeaders,
} from "../../src/lib/security/policy.ts";
import { securityConfig, type SecurityConfig } from "../../src/config/security.ts";
import { themeInitScript } from "../../src/context/theme-init.ts";

function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy.split(";").map((part) => {
      const [name, ...sources] = part.trim().split(/\s+/);
      return [name!, sources];
    }),
  );
}

const PRODUCTION = directives(
  contentSecurityPolicy({ nonce: "N0NCE", development: false, config: securityConfig }),
);

test("production carries every directive criterion 1 names", () => {
  assert.deepEqual(PRODUCTION.get("default-src"), ["'self'"]);
  assert.deepEqual(PRODUCTION.get("object-src"), ["'none'"]);
  assert.deepEqual(PRODUCTION.get("base-uri"), ["'self'"]);
  assert.deepEqual(PRODUCTION.get("form-action"), ["'self'"]);
  assert.deepEqual(PRODUCTION.get("frame-ancestors"), ["'none'"]);
});

test("script runs by nonce or by hash, never inline and never eval'd", () => {
  const script = PRODUCTION.get("script-src")!;
  assert.ok(script.includes("'nonce-N0NCE'"));
  assert.ok(script.includes("'strict-dynamic'"));
  assert.ok(!script.includes("'unsafe-inline'"));
  assert.ok(!script.includes("'unsafe-eval'"));
  // `'strict-dynamic'` makes a browser ignore `'self'` anyway; leaving it out
  // says so, rather than implying same-origin script is trusted. Every
  // response under `/api/backend/` is same-origin.
  assert.ok(!script.includes("'self'"));
});

test("a <style> element needs the nonce, and an attribute does not", () => {
  assert.deepEqual(PRODUCTION.get("style-src"), ["'self'", "'nonce-N0NCE'"]);
  assert.deepEqual(PRODUCTION.get("style-src-attr"), ["'unsafe-inline'"]);
});

test("the theme script is admitted by the hash of its exact text", () => {
  const expected = `'sha256-${createHash("sha256").update(themeInitScript).digest("base64")}'`;
  assert.equal(sha256Source(themeInitScript), expected);
  assert.ok(PRODUCTION.get("script-src")!.includes(expected));

  // The hash is why `global-error.tsx` — a client component, with no way to
  // learn the nonce — can still paint the theme before first paint. That only
  // holds while it writes this constant rather than a copy of it.
  const globalError = readFileSync("src/app/global-error.tsx", "utf8");
  assert.match(globalError, /import \{ themeInitScript \} from "@\/context\/ThemeProvider"/);
  assert.match(globalError, /__html: themeInitScript/);
});

test("the browser talks to this origin only, and loads media from the backend", () => {
  const withBackend = directives(
    contentSecurityPolicy({
      nonce: "n",
      development: false,
      backendOrigin: "https://api.example.test",
      brandingOrigin: "https://brand.example.test",
      config: securityConfig,
    }),
  );
  // Every data request goes through `/api/backend/…`.
  assert.deepEqual(withBackend.get("connect-src"), ["'self'"]);
  assert.ok(withBackend.get("img-src")!.includes("https://api.example.test"));
  assert.ok(withBackend.get("img-src")!.includes("https://brand.example.test"));
  assert.ok(withBackend.get("media-src")!.includes("https://api.example.test"));
  // Fonts are vendored; FullCalendar's icon font is a data URL.
  assert.deepEqual(withBackend.get("font-src"), ["'self'", "data:"]);
});

test("a fork's sources are added to the base's, never substituted for them", () => {
  const fork: SecurityConfig = {
    ...securityConfig,
    connectSrc: ["wss://logs.example.test"],
    imgSrc: ["https://cdn.example.test"],
    frameAncestors: ["https://portal.example.test"],
  };
  const policy = directives(
    contentSecurityPolicy({ nonce: "n", development: false, config: fork }),
  );
  assert.deepEqual(policy.get("connect-src"), ["'self'", "wss://logs.example.test"]);
  assert.ok(policy.get("img-src")!.includes("'self'"));
  assert.ok(policy.get("img-src")!.includes("https://cdn.example.test"));
  // Framing is the one list that replaces `'none'`: listing an ancestor is
  // the decision to be framed by it.
  assert.deepEqual(policy.get("frame-ancestors"), ["https://portal.example.test"]);
  assert.ok(
    !staticSecurityHeaders({ production: true, config: fork }).some(
      (h) => h.key === "X-Frame-Options",
    ),
    "X-Frame-Options: DENY beside an allowed ancestor would contradict it",
  );
});

test("next dev gets eval and inline style, and nothing else changes", () => {
  const dev = directives(
    contentSecurityPolicy({ nonce: "n", development: true, config: securityConfig }),
  );
  assert.ok(dev.get("script-src")!.includes("'unsafe-eval'"));
  // A nonce beside `'unsafe-inline'` would switch it off, so dev has none here.
  assert.deepEqual(dev.get("style-src"), ["'self'", "'unsafe-inline'"]);
  assert.equal(dev.get("frame-ancestors")![0], "'none'");
});

test("the static set: nosniff, referrer, permissions, opener, framing, and HSTS in production", () => {
  const production = new Map(
    staticSecurityHeaders({ production: true, config: securityConfig }).map((h) => [
      h.key,
      h.value,
    ]),
  );
  assert.equal(production.get("X-Content-Type-Options"), "nosniff");
  assert.equal(production.get("Referrer-Policy"), "strict-origin-when-cross-origin");
  for (const feature of ["camera", "microphone", "geolocation", "payment"]) {
    assert.match(production.get("Permissions-Policy")!, new RegExp(`${feature}=\\(\\)`));
  }
  assert.equal(production.get("Cross-Origin-Opener-Policy"), "same-origin");
  assert.equal(production.get("X-Frame-Options"), "DENY");
  assert.equal(production.get("Strict-Transport-Security"), "max-age=31536000");

  const development = staticSecurityHeaders({ production: false, config: securityConfig });
  assert.ok(!development.some((h) => h.key === "Strict-Transport-Security"));
});

test("an API response loads nothing and cannot be framed", () => {
  assert.equal(API_CONTENT_SECURITY_POLICY, "default-src 'none'; frame-ancestors 'none'");
});

test("a nonce is 128 random bits, new every time", () => {
  const first = createNonce();
  assert.equal(Buffer.from(first, "base64").length, 16);
  assert.notEqual(first, createNonce());
});

test("only an http(s) URL has an origin to admit", () => {
  assert.equal(originOf("https://api.example.test/v1/"), "https://api.example.test");
  assert.equal(originOf(undefined), undefined);
  assert.equal(originOf(""), undefined);
  assert.equal(originOf("/relative"), undefined);
  assert.equal(originOf("javascript:alert(1)"), undefined);
});
