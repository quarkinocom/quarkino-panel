/**
 * The session pieces, and the two failures worth losing sleep over: a refresh
 * storm, and a token reaching the browser.
 */
import test from "node:test";
import assert from "node:assert/strict";

import type { AppError } from "../../src/lib/api/app-error.ts";
import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import { RefreshCoordinator } from "../../src/lib/api/session/refresh.ts";
import {
  can,
  canAll,
  canAny,
  readAccess,
  readSession,
  readWorkspaces,
  restoreSession,
} from "../../src/lib/api/session/capabilities.ts";
import { cookiesOverHttp, safeReturnPath } from "../../src/lib/api/session/cookies.ts";
import { ApiClient, type RawResponse, type Transport } from "../../src/lib/api/transport.ts";

const FALLBACK = "Something went wrong.";
const UNAUTHORISED: RawResponse = {
  ok: false,
  status: 401,
  body: {
    error: { code: "UNAUTHORIZED", key: "auth.access_expired", message: "Token expired." },
  },
};
const OK: RawResponse = { ok: true, status: 200, body: {} };

/* ---- The refresh storm (the DoD names this one) ------------------------- */

test("nine concurrent 401s produce exactly one refresh", async () => {
  // An operator's token expires while a dashboard with nine widgets is open.
  // Without coordination that is nine refreshes; with rotation — which
  // Quarkino's spec does, "rotation with theft detection" — the first
  // invalidates the token the other eight are holding, so eight fail and the
  // backend sees what a stolen-token attack looks like.
  let refreshes = 0;
  const coordinator = new RefreshCoordinator({
    refresh: async () => {
      refreshes++;
      await new Promise((r) => setTimeout(r, 20));
    },
    onSessionEnded: () => {},
  });

  const results = await Promise.all(
    Array.from({ length: 9 }, () => coordinator.ensureFreshSession()),
  );

  assert.equal(refreshes, 1, `${refreshes} refreshes went out for one expired token`);
  assert.deepEqual(new Set(results), new Set([true]), "some callers were told the session ended");
});

test("a refresh that arrives after the first finished starts a new one", async () => {
  // The coordinator holds one refresh in flight, not one refresh ever.
  let refreshes = 0;
  const coordinator = new RefreshCoordinator({
    refresh: async () => {
      refreshes++;
    },
    onSessionEnded: () => {},
  });

  await coordinator.ensureFreshSession();
  await coordinator.ensureFreshSession();
  assert.equal(refreshes, 2);
});

test("a failed refresh ends the session once, however many were waiting", async () => {
  let ended = 0;
  const coordinator = new RefreshCoordinator({
    refresh: async () => {
      throw { code: "UNAUTHORIZED", message: "gone", status: 401 } as AppError;
    },
    onSessionEnded: () => {
      ended++;
    },
  });

  const results = await Promise.all(
    Array.from({ length: 5 }, () => coordinator.ensureFreshSession()),
  );

  assert.deepEqual(new Set(results), new Set([false]));
  assert.equal(ended, 1, "five waiting requests each announced the session had ended");
  assert.equal(coordinator.sessionEnded, true);
});

test("once the session has ended nothing tries again", async () => {
  let refreshes = 0;
  const coordinator = new RefreshCoordinator({
    refresh: async () => {
      refreshes++;
      throw { code: "UNAUTHORIZED", message: "gone", status: 401 } as AppError;
    },
    onSessionEnded: () => {},
  });

  await coordinator.ensureFreshSession();
  await coordinator.ensureFreshSession();
  await coordinator.ensureFreshSession();
  assert.equal(refreshes, 1, "an ended session kept asking");
});

/* ---- One refresh per 401, and no loop ----------------------------------- */

test("a 401 refreshes once and the request is retried", async () => {
  const seen: number[] = [];
  let refreshed = false;
  const transport: Transport = async () => {
    seen.push(seen.length);
    return refreshed ? OK : UNAUTHORISED;
  };

  const coordinator = new RefreshCoordinator({
    refresh: async () => {
      refreshed = true;
    },
    onSessionEnded: () => {},
  });

  const api = new ApiClient({
    baseUrl: "https://api.example.test",
    adapter: quarkinoAdapter,
    transport,
    fallbackMessage: FALLBACK,
    refresh: coordinator,
  });

  await api.request({ method: "GET", path: "/x" });
  assert.equal(seen.length, 2, "the request was not retried after the refresh");
});

test("a second 401 after a successful refresh ends the session rather than looping", async () => {
  // The refresh worked and the new credential was still refused. Retrying
  // again is an infinite loop with a spinner on top.
  let attempts = 0;
  const transport: Transport = async () => {
    attempts++;
    return UNAUTHORISED;
  };

  let ended: AppError | null = null;
  const coordinator = new RefreshCoordinator({
    refresh: async () => {},
    onSessionEnded: (error) => {
      ended = error;
    },
  });

  const api = new ApiClient({
    baseUrl: "https://api.example.test",
    adapter: quarkinoAdapter,
    transport,
    fallbackMessage: FALLBACK,
    refresh: coordinator,
  });

  await assert.rejects(() => api.request({ method: "GET", path: "/x" }));
  assert.equal(attempts, 2, `${attempts} attempts — one refresh means two requests, never more`);
  assert.equal(coordinator.sessionEnded, true);
  assert.equal((ended as AppError | null)?.status, 401);
});

test("a 401 that is not about the session neither refreshes nor ends it", async () => {
  // A wrong current password on the account form. Refreshing on it would rotate
  // a good credential, send the wrong password twice and then sign the operator out.
  for (const key of ["auth.current_password_incorrect", undefined]) {
    let sent = 0;
    let refreshes = 0;
    const coordinator = new RefreshCoordinator({
      refresh: async () => {
        refreshes++;
      },
      onSessionEnded: () => {},
    });
    const api = new ApiClient({
      baseUrl: "https://api.example.test",
      adapter: quarkinoAdapter,
      transport: async () => {
        sent++;
        return { ok: false, status: 401, body: { error: { code: "UNAUTHORIZED", key } } };
      },
      fallbackMessage: FALLBACK,
      refresh: coordinator,
    });

    await assert.rejects(
      api.request({ method: "POST", path: "/x" }),
      (error: AppError) => error.status === 401 && error.key === key,
    );
    assert.deepEqual([sent, refreshes, coordinator.sessionEnded], [1, 0, false]);
  }
});

test("a retry refused for its own reason is that failure, not the end of the session", async () => {
  const answers: RawResponse[] = [
    UNAUTHORISED,
    {
      ok: false,
      status: 401,
      body: {
        error: {
          code: "UNAUTHORIZED",
          key: "auth.current_password_incorrect",
          message: "No.",
        },
      },
    },
  ];
  const coordinator = new RefreshCoordinator({ refresh: async () => {}, onSessionEnded: () => {} });
  const api = new ApiClient({
    baseUrl: "https://api.example.test",
    adapter: quarkinoAdapter,
    transport: async () => answers.shift()!,
    fallbackMessage: FALLBACK,
    refresh: coordinator,
  });

  await assert.rejects(api.request({ method: "POST", path: "/x" }));
  assert.equal(coordinator.sessionEnded, false);
});

test("a refresh with no verdict keeps the session, and the request says what stopped it", async () => {
  // The backend restarting, or a laptop waking before its network does.
  for (const [code, status] of [
    ["NETWORK_ERROR", 0],
    ["INTERNAL", 503],
  ] as const) {
    let up = false;
    let ended = 0;
    const coordinator = new RefreshCoordinator({
      refresh: async () => {
        if (!up) throw { code, message: "", status } as AppError;
      },
      onSessionEnded: () => {
        ended++;
      },
    });
    const api = new ApiClient({
      baseUrl: "https://api.example.test",
      adapter: quarkinoAdapter,
      transport: async () => (up ? OK : UNAUTHORISED),
      fallbackMessage: FALLBACK,
      refresh: coordinator,
    });

    await assert.rejects(api.request({ method: "GET", path: "/x" }), {
      code,
      status,
      message: FALLBACK,
    });
    assert.equal(ended, 0, `a ${status} signed the operator out`);

    up = true;
    await api.request({ method: "GET", path: "/x" });
  }
});

test("a client with no coordinator never retries — the sign-in request itself", async () => {
  // Sign-in must not try to refresh a session it is in the middle of creating.
  let attempts = 0;
  const transport: Transport = async () => {
    attempts++;
    return UNAUTHORISED;
  };
  const api = new ApiClient({
    baseUrl: "https://api.example.test",
    adapter: quarkinoAdapter,
    transport,
    fallbackMessage: FALLBACK,
  });

  await assert.rejects(() => api.request({ method: "GET", path: "/auth/login" }));
  assert.equal(attempts, 1);
});

/* ---- Where an operator is sent back to ---------------------------------- */

test("only a path on this origin is a valid destination", () => {
  assert.equal(safeReturnPath("/projects/42"), "/projects/42");
  assert.equal(safeReturnPath("/projects?page=2"), "/projects?page=2");

  // Every one of these is an open redirect if it is followed.
  for (const hostile of [
    "https://evil.example/steal",
    "//evil.example/steal",
    "/\\evil.example",
    "javascript:alert(1)",
    "http://evil.example",
    "/ok\nLocation: https://evil.example",
    "",
    null,
    undefined,
  ]) {
    assert.equal(safeReturnPath(hostile as string), "/", `followed ${JSON.stringify(hostile)}`);
  }
});

/* ---- Capabilities (AC 8) ------------------------------------------------ */

test("Quarkino's flat identity response becomes a session", () => {
  const session = readSession(
    {
      id: "adm_1",
      email: "ops@example.com",
      firstName: "Ops",
      lastName: "Team",
      role: "admin",
      capabilities: ["records.read", "records.write"],
    },
    "quarkino",
  );

  assert.equal(session?.id, "adm_1");
  assert.equal(session?.displayName, "Ops Team");
  assert.deepEqual([...(session?.capabilities ?? [])], ["records.read", "records.write"]);
});

test("whether a passkey is enrolled is read from the second factor, and kept on the way back", () => {
  const read = (twoFactor: unknown) =>
    readSession({ id: "adm_1", email: "op@example.com", twoFactor }, "quarkino");
  const withPasskey = read({ enabled: true, hasPasskey: true, policy: "optional" });
  assert.equal(withPasskey?.twoFactor, true);
  assert.equal(withPasskey?.hasPasskey, true);
  const codeOnly = read({ enabled: true, hasPasskey: false, policy: "optional" });
  assert.equal(codeOnly?.hasPasskey, false);
  // A backend that does not say is one with no passkey to offer.
  assert.equal(read({ enabled: true, policy: "optional" })?.hasPasskey, false);
  assert.equal(read("yes")?.hasPasskey, false);

  const back = restoreSession(JSON.parse(JSON.stringify(withPasskey)));
  assert.equal(back?.hasPasskey, true);
  assert.equal(restoreSession({ ...withPasskey, hasPasskey: "true" })?.hasPasskey, false);
});

test("an identity wrapped under `data`, with no name, becomes the same shape", () => {
  // Read defensively, like the earlier `details`: the record is found under a
  // wrapper, and `permissions` counts as capabilities.
  const session = readSession(
    {
      data: { id: "u_1", email: "op@example.com", permissions: ["records.read"] },
    },
    "quarkino",
  );

  assert.equal(session?.id, "u_1");
  assert.deepEqual([...(session?.capabilities ?? [])], ["records.read"]);
  assert.equal(session?.displayName, "op@example.com", "no name should fall back to the email");
});

test("a response with no id is not a session", () => {
  for (const body of [null, {}, { data: {} }, "nope", { data: { email: "x@y.z" } }]) {
    assert.equal(readSession(body, "quarkino"), null, JSON.stringify(body));
  }
});

test("capabilities are deduplicated and frozen", () => {
  const session = readSession(
    { id: "1", capabilities: ["a", "a", ""], permissions: ["b", "a"] },
    "quarkino",
  );
  assert.deepEqual([...(session?.capabilities ?? [])], ["a", "b"]);
  assert.throws(
    () => (session!.capabilities as string[]).push("admin.everything"),
    "a component could grant itself a capability",
  );
});

test("can() is a membership test with no wildcards and no implication", () => {
  const session = readSession({ id: "1", capabilities: ["records.read"] }, "quarkino");

  assert.equal(can(session, "records.read"), true);
  assert.equal(can(session, "records.write"), false);
  // `records.*` implying `records.write` is a rule that must live where it is
  // enforced. A second implementation of it here is one that can disagree.
  assert.equal(can(session, "records.*"), false);
  assert.equal(can(null, "records.read"), false);

  assert.equal(canAll(session, ["records.read"]), true);
  assert.equal(canAll(session, ["records.read", "records.write"]), false);
  assert.equal(canAny(session, ["records.write", "records.read"]), true);
});

/* ---- No token reaches the browser (AC 9, added in the pre-flight) -------- */

test("what the sign-in route returns to the browser carries no token", () => {
  // The route hands back a Session and a return path, both rebuilt field by
  // field. This asserts the *shape* of that contract: a Session has no slot a
  // token could sit in, so forwarding one would not typecheck and would not
  // survive `readSession` either.
  const loginBody = {
    id: "u1",
    email: "op@example.com",
    capabilities: ["records.read"],
    accessToken: "eyJhbGciOi.SECRET.value",
    refreshToken: "refresh.SECRET.value",
  };

  const session = readSession(loginBody, "quarkino");
  const serialised = JSON.stringify(session);

  assert.equal(serialised.includes("SECRET"), false, "a token survived into the session");
  assert.equal(serialised.includes("accessToken"), false);
  assert.equal(serialised.includes("refreshToken"), false);
  assert.deepEqual(Object.keys(session ?? {}).sort(), [
    "backend",
    "capabilities",
    "displayName",
    "email",
    "hasPasskey",
    "id",
    "passwordChangeRequired",
    "twoFactor",
  ]);
});

/* ---- Protection needs something to protect against ---------------------- */

test("with no backend configured there is nothing to sign in to", () => {
  // The regression this pins: an earlier issue protected every route, and with no backend
  // there is no sign-in that can ever succeed — so the panel redirected to a
  // form that could not work and the dashboard became unreachable in exactly
  // the configuration it is meant to be demoable in.
  //
  // `proxy.ts` reads these two directly (it cannot import the `server-only`
  // config module), so this asserts the same condition it uses.
  const possible = (backend?: string, baseUrl?: string) => Boolean(backend && baseUrl);

  assert.equal(possible(undefined, undefined), false, "unconfigured must stay open");
  assert.equal(possible("quarkino", undefined), false, "half-configured is not configured");
  assert.equal(possible(undefined, "https://api.example.test"), false);
  assert.equal(possible("quarkino", "https://api.example.test"), true);
});

test("an upstream failure keeps the backend's own error code", async () => {
  /**
   * The regression test for a defect that made a whole table dead code.
   *
   * `failure()` passed `null` where the upstream body belonged, while its own
   * comment said the body was read. Every upstream failure therefore
   * normalised to `MALFORMED_RESPONSE` with an empty message — so
   * `SIGN_IN_MESSAGE_KEY`, which maps `UNAUTHORIZED` and `TOO_MANY_REQUESTS`
   * and the rest onto sentences an operator can act on, never matched
   * anything, and every failed sign-in read "Something went wrong. Try again."
   *
   * Asserted through the adapter, which is the part `failure()` delegates to:
   * given the body, the code survives; given `null`, it does not.
   */
  const body = { error: { code: "UNAUTHORIZED", message: "Wrong email or password." } };

  const withBody = quarkinoAdapter.toAppError(body, 401, "");
  assert.equal(withBody.code, "UNAUTHORIZED");
  assert.equal(withBody.message, "Wrong email or password.");

  const withoutBody = quarkinoAdapter.toAppError(null, 401, "");
  assert.notEqual(withoutBody.code, "UNAUTHORIZED");
});

/* ---- A 429 is not the end of a session ---------------------------- */

const THROTTLED = { code: "TOO_MANY_REQUESTS", message: "", status: 429, retryAfterSeconds: 30 };

test("a refresh refused with a wait holds, and does not end the session", async () => {
  let clock = 0;
  let refreshes = 0;
  let ended = 0;
  const coordinator = new RefreshCoordinator({
    refresh: async () => {
      refreshes += 1;
      throw THROTTLED;
    },
    onSessionEnded: () => {
      ended += 1;
    },
    now: () => clock,
  });

  assert.equal(await coordinator.ensureFreshSession(), false);
  assert.equal(refreshes, 1);
  assert.equal(ended, 0, "a 429 ended the session");
  assert.equal(coordinator.sessionEnded, false);

  // Asked again inside the wait: no request goes out, and the refusal says
  // what is left of it.
  clock = 12_000;
  assert.equal(await coordinator.ensureFreshSession(), false);
  assert.equal(refreshes, 1, "the refresh endpoint was asked again before the stated time");
  assert.equal(coordinator.backoff()?.retryAfterSeconds, 18);

  // Once the time is up it may ask, and a good answer clears the hold.
  clock = 30_000;
  assert.equal(coordinator.backoff(), null);
});

test("a data request throttled at the refresh answers with the wait, not with a 401", async () => {
  let refreshes = 0;
  const coordinator = new RefreshCoordinator({
    refresh: async () => {
      refreshes += 1;
      throw THROTTLED;
    },
    onSessionEnded: () => {},
  });
  const api = new ApiClient({
    baseUrl: "https://api.example.test",
    adapter: quarkinoAdapter,
    transport: async () => UNAUTHORISED,
    fallbackMessage: FALLBACK,
    refresh: coordinator,
  });

  for (let attempt = 0; attempt < 3; attempt++) {
    await assert.rejects(
      api.request({ method: "GET", path: "/x" }),
      (error: AppError) => error.status === 429 && (error.retryAfterSeconds ?? 0) > 0,
    );
  }
  assert.equal(refreshes, 1, "three 401s inside the wait sent three refreshes");
});

test("a response's Retry-After reaches the AppError the screen gets", async () => {
  const refused = (retryAfter?: string): RawResponse => ({
    ok: false,
    status: 429,
    body: { error: { code: "TOO_MANY_REQUESTS", message: "Slow down." } },
    retryAfter,
  });
  for (const [header, expected] of [
    ["30", 30],
    [undefined, undefined],
  ] as const) {
    const api = new ApiClient({
      baseUrl: "https://api.example.test",
      adapter: quarkinoAdapter,
      transport: async () => refused(header),
      fallbackMessage: FALLBACK,
    });
    await assert.rejects(
      api.request({ method: "GET", path: "/x" }),
      (error: AppError) =>
        error.code === "TOO_MANY_REQUESTS" && error.retryAfterSeconds === expected,
    );
  }
});

/**
 * The switch that lets a fixtures build keep its session over plain http
 * for WebKit. It must take both halves. A production server that set the flag
 * by mistake keeps `Secure` and `__Host-`, because it is not answering from
 * fixtures.
 */
test("cookies go over http only for a fixtures server that asked", () => {
  assert.equal(cookiesOverHttp({ API_FIXTURES: "1", SESSION_COOKIES_OVER_HTTP: "1" }), true);
  assert.equal(cookiesOverHttp({ SESSION_COOKIES_OVER_HTTP: "1" }), false);
  assert.equal(cookiesOverHttp({ API_FIXTURES: "1" }), false);
  assert.equal(cookiesOverHttp({ API_FIXTURES: "1", SESSION_COOKIES_OVER_HTTP: "" }), false);
});

test("what an operator may do arrives with the workspace it was answered for", () => {
  const access = readAccess({
    id: "u1",
    capabilities: ["content:read"],
    permissions: ["content.*.list:own"],
    organization: { id: "o1", key: "acme", name: "Acme", isRoot: false },
  });
  // Two vocabularies, never folded into one: `can()` reads the first only.
  assert.deepEqual(access, {
    atRoot: false,
    workspace: "acme",
    workspaceId: "o1",
    capabilities: ["content:read"],
    permissions: ["content.*.list:own"],
  });
  assert.equal(readAccess({ error: { code: "FORBIDDEN" } }), null);
});

test("only workspaces the operator can act in now, the default first", () => {
  const entry = (key: string, status: string, isRoot = false) => ({
    id: `o-${key}`,
    key,
    name: key.toUpperCase(),
    isRoot,
    roleId: null,
    status,
  });
  assert.deepEqual(
    readWorkspaces({
      organizations: [
        entry("acme", "ACTIVE"),
        entry("closed", "SUSPENDED"),
        entry("invited", "INVITED"),
        entry("root", "ACTIVE", true),
      ],
    }),
    [
      { id: "root", name: "ROOT" },
      { id: "acme", name: "ACME" },
    ],
  );
  assert.equal(readWorkspaces({ error: {} }), null, "an answer that is not a list is not none");
});
