/**
 * The data route: what a request may reach, what it carries, and what
 * comes back. Every decision lives in `forward.ts` as a plain function, so each
 * one is held here without a server.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import type { BackendConfig } from "../../src/lib/api/session/backend.ts";
import {
  credentialHeaders,
  forwardData,
  forwardRequestHeaders,
  forwardResponseHeaders,
  isCrossSiteWrite,
  refreshRequestInit,
  resolveUpstreamUrl,
  upstreamCookieValues,
  type DataRequest,
} from "../../src/lib/api/session/forward.ts";
import { requestUrl } from "../../src/lib/api/transport.ts";

const QUARKINO: BackendConfig = {
  name: "quarkino",
  baseUrl: "https://api.quarkino.test",
  loginPath: "/admin/auth/login",
  twoFactorPath: "/auth/2fa",
  passkeyOptionsPath: "/auth/2fa/webauthn/options",
  refreshPath: "/auth/refresh",
  logoutPath: "/admin/auth/logout",
  passwordResetPath: "/admin/auth/password-reset",
  passwordResetCompletePath: "/admin/auth/password-reset/complete",
  stepUpPath: "/me/security/step-up",
  stepUpPasskeyOptionsPath: "/me/security/step-up/options",
  mePath: "/admin/auth/me",
  accessPath: "/admin/me",
  workspacesPath: "/me/organizations",
  workspaceHeader: "x-organization",
  configPath: "/config/",
  signInConfigPath: "/auth/config",
  cookieNames: { access: "access_token", refresh: "refresh_token", stepUp: "step_up" },
};

const PANEL = "https://panel.test";

/* ---- Where a path may go ------------------------------------------------ */

test("a data path resolves onto the backend's origin, with its query", () => {
  const url = resolveUpstreamUrl(["admin", "users"], "?page=2&q=a%20b", QUARKINO.baseUrl);
  assert.equal(url?.href, "https://api.quarkino.test/admin/users?page=2&q=a%20b");
});

test("no path can leave the configured backend", () => {
  // Each of these is a way a path has been used to reach another host.
  const hostile: string[][] = [
    ["", "evil.example", "x"], // `//evil.example/x`
    ["..", "..", "etc"],
    ["."],
    ["a", "..", "b"],
    [],
    ["a\u0000b"],
    ["a\nb"],
  ];
  for (const segments of hostile) {
    assert.equal(
      resolveUpstreamUrl(segments, "", QUARKINO.baseUrl),
      null,
      `${JSON.stringify(segments)} was allowed to resolve`,
    );
  }
});

test("a segment that decoded to a slash or a scheme stays data", () => {
  // The catch-all decodes `%2F`, so a segment can contain `/`. Re-encoded, it
  // cannot become structure; a `http:` segment cannot become a scheme.
  const slash = resolveUpstreamUrl(["a/b", "c"], "", QUARKINO.baseUrl);
  assert.equal(slash?.pathname, "/a%2Fb/c");
  assert.equal(slash?.origin, "https://api.quarkino.test");

  const scheme = resolveUpstreamUrl(["http:", "evil.example"], "", QUARKINO.baseUrl);
  assert.equal(scheme?.origin, "https://api.quarkino.test");

  const backslash = resolveUpstreamUrl(["\\evil.example"], "", QUARKINO.baseUrl);
  assert.equal(backslash?.origin, "https://api.quarkino.test");
});

test("an unparseable base resolves nothing", () => {
  assert.equal(resolveUpstreamUrl(["a"], "", "not a url"), null);
});

/* ---- What counts as a cross-site write ------------------------------------ */

test("a write from another site is refused; a read never is", () => {
  const h = (init: Record<string, string>) => new Headers(init);

  assert.equal(isCrossSiteWrite("GET", h({ "sec-fetch-site": "cross-site" }), PANEL), false);
  assert.equal(isCrossSiteWrite("POST", h({ "sec-fetch-site": "same-origin" }), PANEL), false);
  assert.equal(isCrossSiteWrite("POST", h({ "sec-fetch-site": "cross-site" }), PANEL), true);
  // Same *site* is not same *origin*: a sibling subdomain is exactly the
  // attacker `__Host-` cookies exist to keep out.
  assert.equal(isCrossSiteWrite("DELETE", h({ "sec-fetch-site": "same-site" }), PANEL), true);
  // No Sec-Fetch-Site: Origin decides, and no Origin is not a browser.
  assert.equal(isCrossSiteWrite("PUT", h({ origin: "https://evil.example" }), PANEL), true);
  assert.equal(isCrossSiteWrite("PUT", h({ origin: PANEL }), PANEL), false);
  assert.equal(isCrossSiteWrite("PATCH", h({}), PANEL), false);
});

/* ---- Headers, both ways ------------------------------------------------- */

test("the browser's cookies, authorisation and host never reach the backend", () => {
  const out = forwardRequestHeaders(
    new Headers({
      cookie: "__Host-panel_session=secret",
      authorization: "Bearer from-the-browser",
      host: "panel.test",
      origin: PANEL,
      "x-forwarded-for": "10.0.0.1",
      accept: "application/json",
      "content-type": "application/json",
      "accept-language": "fa",
    }),
  );
  assert.deepEqual([...out.keys()].sort(), ["accept", "accept-language", "content-type"]);
});

test("a backend cookie never reaches the browser; Retry-After does", () => {
  const upstream = new Headers({ "content-type": "application/json", "retry-after": "30" });
  upstream.append("set-cookie", "access_token=rotated; Path=/");
  const out = forwardResponseHeaders(upstream);
  assert.equal(out.get("set-cookie"), null);
  assert.equal(out.get("retry-after"), "30");
});

/* ---- Credentials -------------------------------------------------------- */

test("each call presents the right credential", () => {
  const held = { access: "A", refresh: "R" };

  assert.deepEqual(credentialHeaders(QUARKINO, held, "access"), { cookie: "access_token=A" });
  assert.deepEqual(credentialHeaders(QUARKINO, held, "refresh"), { cookie: "refresh_token=R" });
  assert.deepEqual(credentialHeaders(QUARKINO, held, "logout"), {
    cookie: "access_token=A; refresh_token=R",
  });

  // The proof of a recent re-authentication goes with data calls and nowhere else.
  const proven = { ...held, stepUp: "S" };
  assert.deepEqual(credentialHeaders(QUARKINO, proven, "access"), {
    cookie: "access_token=A; step_up=S",
  });
  assert.deepEqual(credentialHeaders(QUARKINO, proven, "refresh"), { cookie: "refresh_token=R" });

  assert.deepEqual(credentialHeaders(QUARKINO, {}, "access"), {});
  assert.deepEqual(credentialHeaders(QUARKINO, { access: "A" }, "logout"), {
    cookie: "access_token=A",
  });
});

test("the refresh presents the refresh cookie alone, with no body", () => {
  const init = refreshRequestInit(QUARKINO, { access: "A", refresh: "R" });
  assert.equal(init.method, "POST");
  assert.equal(init.body, undefined);
  assert.equal(new Headers(init.headers).get("cookie"), "refresh_token=R");
  assert.equal(new Headers(init.headers).get("authorization"), null);
});

test("the refresh names the browser it renews, and a browser cannot replace the token with it", () => {
  const init = refreshRequestInit(
    QUARKINO,
    { refresh: "R" },
    { "user-agent": "Firefox/140", cookie: "refresh_token=stolen" },
  );
  const headers = new Headers(init.headers);
  assert.equal(headers.get("user-agent"), "Firefox/140");
  assert.equal(headers.get("cookie"), "refresh_token=R");
});

test("the backend's Set-Cookie lines yield its own values and nothing else", () => {
  const values = upstreamCookieValues(
    [
      "access_token=eyJ.a.b; Path=/; HttpOnly; Secure; SameSite=Lax; Domain=api.quarkino.test",
      "refresh_token=r-123; Path=/auth; HttpOnly",
      "step_up=s-1; Path=/; HttpOnly; SameSite=Strict",
      "tracking=1; Path=/",
      "broken",
      "access_token=; Max-Age=0",
    ],
    QUARKINO.cookieNames,
  );
  assert.deepEqual(values, { access: "eyJ.a.b", refresh: "r-123", stepUp: "s-1" });
});

/* ---- The whole hop ------------------------------------------------------ */

interface Seen {
  url: string;
  init: RequestInit;
}

function stubFetch(response: () => Response, seen: Seen[]): typeof fetch {
  return (async (input: URL | RequestInfo, init?: RequestInit) => {
    seen.push({ url: String(input), init: init ?? {} });
    return response();
  }) as typeof fetch;
}

function dataRequest(overrides: Partial<DataRequest> = {}): DataRequest {
  return {
    method: "GET",
    segments: ["admin", "users"],
    search: "?page=1",
    headers: new Headers({ cookie: "__Host-panel_session=A", accept: "application/json" }),
    body: null,
    ownOrigin: PANEL,
    held: { access: "A", refresh: "R" },
    ...overrides,
  };
}

test("a data request carries Quarkino's cookie, rebuilt on the server, and nothing of the browser's", async () => {
  const seen: Seen[] = [];
  const response = await forwardData(
    dataRequest(),
    QUARKINO,
    stubFetch(() => Response.json({ items: [] }), seen),
  );

  assert.equal(response.status, 200);
  assert.equal(seen.length, 1);
  assert.equal(seen[0]!.url, "https://api.quarkino.test/admin/users?page=1");
  const headers = new Headers(seen[0]!.init.headers);
  assert.equal(
    headers.get("cookie"),
    "access_token=A",
    "the panel's own cookie was forwarded upstream instead of the backend's",
  );
  assert.equal(headers.get("authorization"), null);
  assert.equal(seen[0]!.init.redirect, "manual");
});

test("a call asks in the panel's language, and in the browser's only where none was chosen", async () => {
  const seen: Seen[] = [];
  const headers = new Headers({ "accept-language": "en-GB,en;q=0.9" });
  const fetchStub = stubFetch(() => Response.json({}), seen);
  await forwardData(dataRequest({ headers, language: "fa" }), QUARKINO, fetchStub);
  await forwardData(dataRequest({ headers }), QUARKINO, fetchStub);
  assert.deepEqual(
    seen.map(({ init }) => new Headers(init.headers).get("accept-language")),
    ["fa", "en-GB,en;q=0.9"],
  );
});

test("a body is forwarded on a write, and a 401 comes back untouched for the client to refresh", async () => {
  const seen: Seen[] = [];
  const response = await forwardData(
    dataRequest({
      method: "POST",
      body: JSON.stringify({ name: "x" }),
      headers: new Headers({ "content-type": "application/json", "sec-fetch-site": "same-origin" }),
    }),
    QUARKINO,
    stubFetch(() => Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 }), seen),
  );
  assert.equal(seen[0]!.init.method, "POST");
  assert.equal(seen[0]!.init.body, JSON.stringify({ name: "x" }));
  assert.equal(response.status, 401);
});

test("the route's own refusals are readable by the adapter", async () => {
  const never = stubFetch(() => {
    throw new Error("the backend must not be called");
  }, []);

  const crossSite = await forwardData(
    dataRequest({ method: "DELETE", headers: new Headers({ "sec-fetch-site": "cross-site" }) }),
    QUARKINO,
    never,
  );
  assert.equal(crossSite.status, 403);
  assert.equal(quarkinoAdapter.toAppError(await crossSite.json(), 403, "").code, "FORBIDDEN");

  const traversal = await forwardData(dataRequest({ segments: [".."] }), QUARKINO, never);
  assert.equal(traversal.status, 404);
  assert.equal(quarkinoAdapter.toAppError(await traversal.json(), 404, "").code, "NOT_FOUND");

  const unconfigured = await forwardData(dataRequest(), null, never);
  assert.equal(unconfigured.status, 503);
  assert.equal(
    quarkinoAdapter.toAppError(await unconfigured.json(), 503, "").code,
    "BACKEND_NOT_CONFIGURED",
  );
});

test("an unreachable backend is a network error, and a redirect is never followed", async () => {
  const down = await forwardData(dataRequest(), QUARKINO, (async () => {
    throw new TypeError("fetch failed");
  }) as typeof fetch);
  assert.equal(down.status, 502);
  assert.equal(quarkinoAdapter.toAppError(await down.json(), 502, "").code, "NETWORK_ERROR");

  const redirected = await forwardData(
    dataRequest(),
    QUARKINO,
    stubFetch(
      () => new Response(null, { status: 302, headers: { location: "https://evil.example" } }),
      [],
    ),
  );
  assert.equal(redirected.status, 502);
});

test("an answer that has not changed is passed on as it is, with what it is known by", async () => {
  const unchanged = await forwardData(
    dataRequest(),
    QUARKINO,
    stubFetch(() => new Response(null, { status: 304, headers: { etag: '"menu-1"' } }), []),
  );
  assert.equal(unchanged.status, 304);
  assert.equal(unchanged.headers.get("etag"), '"menu-1"');
  assert.equal(await unchanged.text(), "");
});

/* ---- The browser's half ------------------------------------------------- */

test("a same-origin base path is a prefix, and an absolute base keeps its old resolution", () => {
  assert.equal(
    requestUrl({ path: "/admin/users", query: { page: "2" } }, "/api/backend").href,
    "http://localhost/api/backend/admin/users?page=2",
  );
  assert.equal(
    requestUrl({ path: "/admin/users" }, "https://api.quarkino.test/ignored").href,
    "https://api.quarkino.test/admin/users",
  );
});

/* ---- The workspace ------------------------------------------------------ */

async function forwardedFrom(headers: Record<string, string>) {
  const sent: Headers[] = [];
  const response = await forwardData(
    {
      method: "GET",
      segments: ["admin", "orders"],
      search: "",
      headers: new Headers(headers),
      body: null,
      ownOrigin: PANEL,
      held: { access: "token" },
    },
    QUARKINO,
    (async (_url: unknown, init?: RequestInit) => {
      sent.push(new Headers(init?.headers));
      return new Response("{}", { status: 200 });
    }) as typeof fetch,
  );
  return { response, sent };
}

test("the page's workspace reaches the backend under the backend's name for it", async () => {
  const { sent } = await forwardedFrom({ "x-workspace": "acme-shop" });
  assert.equal(sent[0]?.get("x-organization"), "acme-shop");
  assert.equal(sent[0]?.get("x-workspace"), null);
});

test("the backend's own header is not the browser's to send", async () => {
  const { sent } = await forwardedFrom({ "x-organization": "acme-shop" });
  assert.equal(sent[0]?.get("x-organization"), null);
});

test("a name that cannot be a workspace is refused, never dropped", async () => {
  // Dropped, the call would be answered from the default workspace.
  for (const name of ["%D8%B4", "a b", "x".repeat(65)]) {
    const { response, sent } = await forwardedFrom({ "x-workspace": name });
    assert.equal(response.status, 403, name);
    assert.equal(sent.length, 0, name);
  }
});

test("a list's trailing slash does not cost a redirect", () => {
  assert.equal(
    requestUrl({ path: "/admin/orders/", query: { page: "2" } }, "/api/backend").pathname,
    "/api/backend/admin/orders",
  );
});
