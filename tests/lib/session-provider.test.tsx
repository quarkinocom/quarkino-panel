import assert from "node:assert/strict";
import test from "node:test";

/**
 * `SessionProvider`, mounted and fed.
 *
 * It existed and was mounted nowhere, so `useSession()` threw on any screen
 * and `can()` answered no screen at all. The server reads the session into
 * the first HTML; the browser asks again only for the one case the server
 * cannot repair — a credential with no session, an access token that expired
 * between requests.
 */
import * as React from "react";
import { act } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { SessionProvider, useSession } from "../../src/lib/api/react/SessionProvider.tsx";
import { SessionSeedProvider, type SessionSeed } from "../../src/lib/api/react/session-seed.tsx";
import { ApiClient } from "../../src/lib/api/transport.ts";
import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import type { AppError } from "../../src/lib/api/app-error.ts";
import type { Session } from "../../src/lib/api/session/capabilities.ts";
import UserDropdown from "../../src/components/header/UserDropdown.tsx";
import { demoUser } from "../../src/config/demo-user.ts";

const OPERATOR: Session = {
  id: "u1",
  email: "grace@example.test",
  displayName: "Grace Hopper",
  capabilities: Object.freeze(["content:read"]),
  twoFactor: false,
  passwordChangeRequired: false,
  backend: "quarkino",
};

function Probe({ onSession }: { onSession: (value: ReturnType<typeof useSession>) => void }) {
  onSession(useSession());
  return null;
}

async function settle() {
  for (let hop = 0; hop < 3; hop++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

function mount(seed: SessionSeed, load?: () => Promise<Session | null>) {
  let latest: ReturnType<typeof useSession> | null = null;
  renderPanel(
    <SessionSeedProvider seed={seed}>
      <SessionProvider load={load}>
        <Probe onSession={(value) => (latest = value)} />
      </SessionProvider>
    </SessionSeedProvider>,
  );
  return () => latest!;
}

test("the server's session is the screen's, with no second request", async () => {
  let loads = 0;
  const current = mount({ session: OPERATOR, hasCredential: true }, async () => {
    loads += 1;
    return null;
  });
  await settle();
  assert.equal(current().session?.displayName, "Grace Hopper");
  assert.equal(loads, 0);
});

test("a credential with no session is asked again; no credential is not", async () => {
  let loads = 0;
  const load = async () => {
    loads += 1;
    return OPERATOR;
  };
  const expired = mount({ session: null, hasCredential: true }, load);
  // The query resolves on the scheduler's clock rather than a fixed number of
  // microtask hops, so wait for the outcome, bounded, instead of guessing.
  for (let hop = 0; hop < 50 && !expired().session; hop++) await settle();
  assert.equal(loads, 1);
  assert.equal(expired().session?.id, "u1");
});

test("nobody signed in, nothing asked", async () => {
  let loads = 0;
  const current = mount({ session: null, hasCredential: false }, async () => {
    loads += 1;
    return OPERATOR;
  });
  await settle();
  assert.equal(loads, 0);
  assert.equal(current().session, null);
});

test("client RBAC hides a door; the server still decides whether it opens", async () => {
  // The UX half: a capability the session lacks is a door not drawn.
  const current = mount({ session: OPERATOR, hasCredential: true });
  await settle();
  assert.equal(current().can("content:read"), true);
  assert.equal(current().can("users:manage"), false);
  assert.equal(current().canAll(["content:read", "users:manage"]), false);
  assert.equal(current().canAny(["content:read", "users:manage"]), true);

  // The security half: nothing on the client grants anything. Even where
  // `can()` says yes, a server that refuses is refused, and the screen gets
  // its 403 — the request was sent and answered, not short-circuited.
  let sent = 0;
  const api = new ApiClient({
    baseUrl: "/api/backend",
    adapter: quarkinoAdapter,
    fallbackMessage: "",
    transport: async () => {
      sent += 1;
      return { ok: false, status: 403, body: { error: { code: "FORBIDDEN", message: "No." } } };
    },
  });
  assert.equal(current().can("content:read"), true);
  await assert.rejects(
    api.request({ method: "GET", path: "/admin/content" }),
    (error: AppError) => error.status === 403 && error.code === "FORBIDDEN",
  );
  assert.equal(sent, 1);
});

test("the account menu names the signed-in operator, not the demo user", async () => {
  const { container } = renderPanel(
    <SessionSeedProvider seed={{ session: OPERATOR, hasCredential: true }}>
      <SessionProvider>
        <UserDropdown />
      </SessionProvider>
    </SessionSeedProvider>,
  );
  await settle();
  const trigger = container.querySelector("button")!;
  // The demo user is an Ada; the operator is not.
  assert.match(trigger.textContent ?? "", /Grace/);
  assert.doesNotMatch(trigger.textContent ?? "", /Ada/);
});

test("with no session, the account menu shows the demo user rather than an empty name", async () => {
  // The fixtures-only case the component documents: a panel run with no
  // backend is demoable rather than broken. The half that must never happen —
  // the demo user in front of a signed-in operator — is the test above.
  const { container } = renderPanel(
    <SessionSeedProvider seed={{ session: null, hasCredential: false }}>
      <SessionProvider>
        <UserDropdown />
      </SessionProvider>
    </SessionSeedProvider>,
  );
  await settle();
  const trigger = container.querySelector("button")!;
  assert.match(trigger.textContent ?? "", new RegExp(demoUser.firstName));
});
