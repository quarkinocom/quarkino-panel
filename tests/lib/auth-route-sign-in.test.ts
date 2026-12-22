/**
 * The sign-in route's three answers, driven through the route itself.
 *
 * The backend sends every one of them as a 200, so the panel has to read the
 * body to know whether anybody is signed in. What is held here is that it does,
 * and that whatever the browser is told carries no credential, half or whole.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

import {
  FIXTURE_FIRST_PASSWORD,
  FIXTURE_OPERATOR,
  FIXTURE_RESET_TOKEN,
  FIXTURE_SECOND_STEP,
} from "../../src/lib/api/fixtures/upstream.ts";
import {
  PASSKEY_COOKIE,
  PASSWORD_RESET_COOKIE,
  REFRESH_COOKIE,
  RETURN_TO_COOKIE,
  SESSION_COOKIE,
  STEP_UP_COOKIE,
  TWO_FACTOR_COOKIE,
} from "../../src/lib/api/session/cookies.ts";
import { solveProof } from "../../src/lib/api/session/proof-of-work.ts";
import { readPasskeyOptions, readUpstreamSignIn } from "../../src/lib/api/session/sign-in.ts";
import { repoRoot } from "../support/files.ts";

interface RouteAnswer {
  status: number;
  body: {
    step?: string;
    returnTo?: string;
    options?: { challenge: string };
    challenge?: { prefix: string; difficulty: number };
    error?: { code: string; key?: string; fields?: Record<string, string> };
  };
  setCookie: string[];
  location: string | null;
}

function route(action: string, body: unknown, cookie = "-", referer?: string): RouteAnswer {
  const output = execFileSync(
    process.execPath,
    [
      "--conditions=react-server",
      "--import",
      "tsx",
      "--disable-warning=ExperimentalWarning",
      resolve(repoRoot, "tests/support/auth-route.mts"),
      action,
      typeof body === "string" ? body : JSON.stringify(body),
      cookie,
    ],
    {
      cwd: repoRoot,
      encoding: "utf8",
      env: {
        ...process.env,
        API_FIXTURES: "1",
        API_BACKEND: "quarkino",
        API_BASE_URL: "http://fixtures.invalid",
        ...(referer ? { AUTH_ROUTE_REFERER: referer } : {}),
      },
    },
  );
  return JSON.parse(output) as RouteAnswer;
}

const password = "fixture";
/** Everything a finished sign-in keeps; it counts as a recent proof too. */
const SIGNED_IN = [REFRESH_COOKIE, SESSION_COOKIE, STEP_UP_COOKIE].sort();
/** The cookies an answer sets to something, by name. */
const kept = (answer: RouteAnswer) =>
  Object.fromEntries(
    answer.setCookie
      .map((line) => line.split(";", 1)[0]!.split("="))
      .filter(([, value]) => value)
      .map(([name, value]) => [name!, value!]),
  );

test("a complete sign-in keeps the session and says only where to go", () => {
  const answer = route(
    "login",
    { email: FIXTURE_OPERATOR.email, password },
    `${RETURN_TO_COOKIE}=/users`,
  );
  assert.equal(answer.status, 200);
  assert.deepEqual(answer.body, { step: "done", returnTo: "/users" });
  assert.deepEqual(Object.keys(kept(answer)).sort(), SIGNED_IN);
});

test("a second factor owed is not a session, and the challenge never reaches the page", () => {
  const first = route("login", { email: FIXTURE_SECOND_STEP.twoFactor, password });
  assert.deepEqual(first.body, { step: "two-factor" });

  const cookies = kept(first);
  assert.deepEqual(Object.keys(cookies), [TWO_FACTOR_COOKIE], "somebody was signed in early");
  const line = first.setCookie.find((entry) => entry.startsWith(TWO_FACTOR_COOKIE))!;
  assert.match(line, /HttpOnly/i);
  assert.match(line, /Max-Age=300/i);

  const challenge = `${TWO_FACTOR_COOKIE}=${cookies[TWO_FACTOR_COOKIE]}`;

  // A wrong code says so by its own key, and leaves the challenge for the next.
  const wrong = route("two-factor", { code: "000000" }, challenge);
  assert.equal(wrong.status, 401);
  assert.equal(wrong.body.error?.key, "security.invalid_two_factor_challenge");
  assert.deepEqual(wrong.setCookie, []);

  const second = route("two-factor", { code: FIXTURE_SECOND_STEP.code }, challenge);
  assert.deepEqual(second.body, { step: "done", returnTo: "/" });
  assert.deepEqual(Object.keys(kept(second)).sort(), SIGNED_IN);
  assert.ok(
    second.setCookie.some((entry) => entry.startsWith(`${TWO_FACTOR_COOKIE}=;`)),
    "the spent challenge was kept",
  );
});

test("a code with no challenge behind it says the time ran out", () => {
  const answer = route("two-factor", { code: FIXTURE_SECOND_STEP.code });
  assert.equal(answer.status, 401);
  assert.equal(answer.body.error?.code, "TWO_FACTOR_EXPIRED");
});

test("a puzzle is passed to the browser, and its solution back", async () => {
  const credentials = { email: FIXTURE_SECOND_STEP.proof, password };
  const asked = route("login", credentials);
  assert.equal(asked.body.step, "proof");
  assert.deepEqual(asked.setCookie, []);

  const { challenge } = asked.body;
  const powSolution = await solveProof(challenge!);
  const solved = route("login", { ...credentials, powPrefix: challenge!.prefix, powSolution });
  assert.equal(solved.body.step, "done");
});

test("a CAPTCHA is reported as one rather than as a session", () => {
  const answer = route("login", { email: FIXTURE_SECOND_STEP.captcha, password });
  assert.deepEqual(answer.body, { step: "captcha" });
  assert.deepEqual(answer.setCookie, []);
});

test("a 200 that is none of the answers signs nobody in", () => {
  for (const body of [
    null,
    [],
    {},
    { twoFactorRequired: true },
    { challengeRequired: true },
    { challengeRequired: true, powChallenge: { prefix: "", difficulty: 4 } },
  ]) {
    assert.equal(readUpstreamSignIn(body), null, JSON.stringify(body));
  }
});

test("a step-up keeps the proof in a cookie and says nothing else", () => {
  const cookies = kept(route("login", { email: FIXTURE_OPERATOR.email, password }));
  const session = `${SESSION_COOKIE}=${cookies[SESSION_COOKIE]}`;

  const wrong = route("step-up", { password: "nope" }, session);
  assert.equal(wrong.status, 400);
  assert.equal(wrong.body.error?.key, "security.password_incorrect");
  assert.deepEqual(wrong.setCookie, []);

  const right = route("step-up", { password }, session);
  assert.deepEqual(right.body, { ok: true });
  assert.deepEqual(Object.keys(kept(right)), [STEP_UP_COOKIE]);
  assert.match(right.setCookie[0]!, /HttpOnly/i);

  assert.equal(route("step-up", {}, session).status, 400, "an empty proof was sent on");
  assert.equal(route("step-up", { password }).status, 401, "nobody was signed in");
});

test("a step-up with a passkey keeps its token on the server, and the grant in a cookie", () => {
  const cookies = kept(route("login", { email: FIXTURE_OPERATOR.email, password }));
  const session = `${SESSION_COOKIE}=${cookies[SESSION_COOKIE]}`;

  const asked = route("step-up-passkey-options", {}, session);
  assert.deepEqual(Object.keys(asked.body), ["options"], "the token was sent to the page");
  const token = kept(asked)[PASSKEY_COOKIE];
  assert.ok(token);
  const held = `${session}; ${PASSKEY_COOKIE}=${token}`;

  const wrong = route("step-up", { passkey: { id: "another" } }, held);
  assert.equal(wrong.status, 400);
  const right = route("step-up", { passkey: { id: FIXTURE_SECOND_STEP.passkey } }, held);
  assert.deepEqual(right.body, { ok: true });
  assert.ok(kept(right)[STEP_UP_COOKIE]);

  // Without the options first there is no token to answer with.
  assert.equal(
    route("step-up", { passkey: { id: FIXTURE_SECOND_STEP.passkey } }, session).status,
    401,
  );
  assert.equal(route("step-up-passkey-options", {}).status, 401, "nobody was signed in");
});

test("a password change says which half was refused, and leaves the session alone", () => {
  const cookies = kept(route("login", { email: FIXTURE_FIRST_PASSWORD.email, password }));
  const session = `${SESSION_COOKIE}=${cookies[SESSION_COOKIE]}`;
  const change = (currentPassword: string, newPassword: string) =>
    route("password", { currentPassword, newPassword }, session);

  assert.equal(change("nope", "long enough").body.error?.key, "auth.current_password_incorrect");
  const short = change(password, "short");
  assert.equal(short.status, 422);
  assert.deepEqual(short.body.error?.fields, { password: FIXTURE_FIRST_PASSWORD.tooShort });

  const done = change(password, "long enough");
  assert.deepEqual(done.body, { ok: true });
  assert.deepEqual(done.setCookie, []);
});

test("a reset link's token leaves the address, and is spent from a cookie", () => {
  const opened = route("open-reset-link", FIXTURE_RESET_TOKEN);
  assert.equal(opened.status, 303);
  assert.equal(opened.location, "/reset-password");
  assert.match(opened.setCookie[0]!, /HttpOnly/i);
  const link = `${PASSWORD_RESET_COOKIE}=${kept(opened)[PASSWORD_RESET_COOKIE]}`;

  // Refused by the policy: the link is still good.
  const short = route("password-reset-complete", { password: "short" }, link);
  assert.equal(short.status, 422);
  assert.deepEqual(short.setCookie, []);

  const done = route("password-reset-complete", { password: "long enough" }, link);
  assert.deepEqual(done.body, { ok: true });
  assert.deepEqual(kept(done), {});
  // The backend ended every session, so this browser's cannot be left behind.
  for (const name of [PASSWORD_RESET_COOKIE, SESSION_COOKIE, REFRESH_COOKIE, STEP_UP_COOKIE]) {
    assert.ok(
      done.setCookie.some((line) => line.startsWith(`${name}=;`)),
      `${name} was kept`,
    );
  }
});

test("a link that is not honoured is one answer, held or not", () => {
  const unknown = route(
    "password-reset-complete",
    { password: "long enough" },
    `${PASSWORD_RESET_COOKIE}=spent`,
  );
  const absent = route("password-reset-complete", { password: "long enough" });
  for (const answer of [unknown, absent]) {
    assert.equal(answer.status, 400);
    assert.equal(answer.body.error?.key, "auth.password_reset_invalid");
  }
  assert.ok(unknown.setCookie.some((line) => line.startsWith(`${PASSWORD_RESET_COOKIE}=;`)));
});

test("asking for a link answers the same for any address", () => {
  const known = route("password-reset", { email: FIXTURE_OPERATOR.email });
  const unknown = route("password-reset", { email: "nobody@example.test" });
  assert.deepEqual(known, unknown);
  assert.deepEqual(known.body, { ok: true });
  assert.equal(route("password-reset", {}).status, 400);
});

test("a passkey answers the second step, and its token never reaches the page", () => {
  const first = kept(route("login", { email: FIXTURE_SECOND_STEP.twoFactor, password }));
  const challenge = `${TWO_FACTOR_COOKIE}=${first[TWO_FACTOR_COOKIE]}`;

  const asked = route("passkey-options", {}, challenge);
  assert.deepEqual(Object.keys(asked.body), ["options"], "the token was sent to the page");
  const token = kept(asked)[PASSKEY_COOKIE];
  assert.ok(token);
  const held = `${challenge}; ${PASSKEY_COOKIE}=${token}`;

  const wrong = route("two-factor", { passkey: { id: "another" } }, held);
  assert.equal(wrong.status, 401);
  const right = route("two-factor", { passkey: { id: FIXTURE_SECOND_STEP.passkey } }, held);
  assert.equal(right.body.step, "done");
  assert.deepEqual(Object.keys(kept(right)).sort(), SIGNED_IN);
});

test("a passkey with no sign-in behind it says the time ran out", () => {
  for (const answer of [
    route("passkey-options", {}),
    route("passkey-options", {}, `${TWO_FACTOR_COOKIE}=stale`),
    route("two-factor", { passkey: { id: "any" } }, `${TWO_FACTOR_COOKIE}=any`),
  ]) {
    assert.equal(answer.status, 401);
    assert.equal(answer.body.error?.code, "TWO_FACTOR_EXPIRED");
  }
});

test("a passkey prompt with a half missing is not one", () => {
  for (const body of [null, {}, { options: {} }, { token: "t" }, { options: [], token: "t" }]) {
    assert.equal(readPasskeyOptions(body), null, JSON.stringify(body));
  }
});

test("a form the browser sent by itself goes back to its page, and nothing in it is kept", () => {
  const sent = { email: FIXTURE_OPERATOR.email, password };
  const back = route("no-script", sent, "-", "http://localhost/signin?from=somewhere");
  assert.equal(back.status, 303);
  assert.equal(back.location, "/signin", "the way back carried more than the path");
  assert.deepEqual(back.setCookie, []);
  assert.ok(!JSON.stringify(back).includes(password), "the password came back");

  // A path that reads as another site is not somewhere to send anybody.
  assert.equal(
    route("no-script", sent, "-", "https://elsewhere.test//evil.test").location,
    "/signin",
  );
  assert.equal(route("no-script", sent).location, "/signin");
});
