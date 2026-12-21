/**
 * The sign-in route's half of an earlier issue, driven through the route itself.
 *
 * The browser only ever sees what `handleAuthAction` returns, so this is where
 * two things are decided that no client test can reach: whether a 429's wait
 * survives the trip from the backend's header into the `AppError` the form
 * reads, and whether a refresh that is refused *for now* signs the operator
 * out. It used to — any failed refresh cleared the session cookies, and a 429
 * is not a failed credential.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

import { FIXTURE_THROTTLED } from "../../src/lib/api/fixtures/upstream.ts";
import { REFRESH_COOKIE, SESSION_COOKIE } from "../../src/lib/api/session/cookies.ts";
import { repoRoot } from "../support/files.ts";

interface RouteAnswer {
  status: number;
  body: { error?: { code: string; status: number; retryAfterSeconds?: number } };
  setCookie: string[];
}

function route(
  backend: string,
  action: string,
  body: unknown,
  cookie?: string,
  env: Record<string, string> = {},
): RouteAnswer {
  const output = execFileSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      "--disable-warning=ExperimentalWarning",
      resolve(repoRoot, "tests/support/auth-route.mts"),
      action,
      body === undefined ? "-" : JSON.stringify(body),
      cookie ?? "-",
    ],
    {
      cwd: repoRoot,
      encoding: "utf8",
      env: {
        ...process.env,
        API_FIXTURES: "1",
        API_BACKEND: backend,
        API_BASE_URL: "http://fixtures.invalid",
        ...env,
      },
    },
  );
  return JSON.parse(output) as RouteAnswer;
}

for (const backend of ["quarkino"]) {
  test(`${backend}: a throttled sign-in says how long, as a number and nothing else`, () => {
    const answer = route(backend, "login", { email: FIXTURE_THROTTLED.withWait, password: "x" });
    assert.equal(answer.status, 429);
    assert.equal(answer.body.error?.retryAfterSeconds, FIXTURE_THROTTLED.seconds);
    // The code survives, so a form that cannot use the wait still says "wait".
    assert.equal(answer.body.error?.code, "RATE_LIMITED");
  });

  test(`${backend}: a throttled sign-in without a header carries no wait`, () => {
    const answer = route(backend, "login", { email: FIXTURE_THROTTLED.withoutWait, password: "x" });
    assert.equal(answer.status, 429);
    assert.equal(answer.body.error?.retryAfterSeconds, undefined);
  });

  test(`${backend}: a refresh refused for now does not sign the operator out`, () => {
    const cookie = `${SESSION_COOKIE}=still-good; ${REFRESH_COOKIE}=${FIXTURE_THROTTLED.refreshToken}`;
    const answer = route(backend, "refresh", undefined, cookie);
    assert.equal(answer.status, 429);
    assert.equal(answer.body.error?.retryAfterSeconds, FIXTURE_THROTTLED.seconds);
    assert.deepEqual(answer.setCookie, [], "the session cookies were cleared on a 429");

    // The premise, the other way round: a refresh that is refused on its
    // merits still clears them.
    const dead = route(backend, "refresh", undefined, `${REFRESH_COOKIE}=not-a-token`);
    assert.equal(dead.status, 401);
    assert.ok(
      dead.setCookie.some((line) => line.startsWith(`${REFRESH_COOKIE}=;`)),
      JSON.stringify(dead.setCookie),
    );
  });
}

test("a backend that is down is a network error, and signs nobody out", () => {
  // Nothing listens on port 1: the real last hop, refused.
  const down = { API_FIXTURES: "", API_BASE_URL: "http://127.0.0.1:1" };

  const login = route("quarkino", "login", { email: "a@example.test", password: "x" }, "-", down);
  assert.equal(login.status, 502);
  assert.equal(login.body.error?.code, "NETWORK_ERROR");

  const cookie = `${SESSION_COOKIE}=still-good; ${REFRESH_COOKIE}=still-good`;
  const refresh = route("quarkino", "refresh", undefined, cookie, down);
  assert.equal(refresh.status, 502);
  assert.deepEqual(refresh.setCookie, [], "a backend restart signed the operator out");
});
