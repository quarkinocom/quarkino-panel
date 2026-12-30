/**
 * What the fixture backend answers, held against the contract it stands in for.
 *
 * The fixtures were written by hand, and more than one has sent something the
 * server never does: a `displayName`, an error code, capabilities the contract
 * does not list. Each made a test pass over a shape that does not exist.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  FIXTURE_FIRST_PASSWORD,
  FIXTURE_OPERATOR,
  FIXTURE_RESET_TOKEN,
  FIXTURE_SECOND_STEP,
  FIXTURE_THROTTLED,
  fixtureFetch,
  fixtureUpstream,
} from "../../src/lib/api/fixtures/upstream.ts";
import { listCurrencies, updateCurrency } from "../../src/lib/api/generated/quarkino-operations.ts";
import type { BackendConfig } from "../../src/lib/api/session/backend.ts";
import { QUARKINO_ENDPOINTS } from "../../src/lib/api/session/quarkino-endpoints.ts";
import { answerOffences, offences, type Schema } from "../support/contract.ts";

const CONFIG: BackendConfig = { ...QUARKINO_ENDPOINTS, baseUrl: "http://fixtures.invalid" };
const { access, refresh } = CONFIG.cookieNames;

const password = "fixture";
const { email } = FIXTURE_OPERATOR;

interface Exchange {
  what: string;
  path: string;
  method?: "GET" | "PATCH";
  body?: Record<string, unknown>;
  cookie?: string;
  workspace?: string;
  status: number;
}

const { loginPath, twoFactorPath, passkeyOptionsPath, refreshPath, logoutPath } = CONFIG;
const { passwordResetPath, passwordResetCompletePath, stepUpPath } = CONFIG;
const { stepUpPasskeyOptionsPath } = CONFIG;
const { mePath, accessPath, workspacesPath } = CONFIG;

const signedIn = `${access}=fixture-access-token`;
const firstPassword = `${access}=${FIXTURE_FIRST_PASSWORD.accessToken}`;
const challengeToken = "fixture-two-factor-challenge";

const EXCHANGES: Exchange[] = [
  { what: "a sign-in", path: loginPath, body: { email, password }, status: 200 },
  { what: "a wrong password", path: loginPath, body: { email, password: "x" }, status: 401 },
  {
    what: "a sign-in that owes a code",
    path: loginPath,
    body: { email: FIXTURE_SECOND_STEP.twoFactor, password },
    status: 200,
  },
  {
    what: "a sign-in that owes a puzzle",
    path: loginPath,
    body: { email: FIXTURE_SECOND_STEP.proof, password },
    status: 200,
  },
  {
    what: "a sign-in that owes a CAPTCHA",
    path: loginPath,
    body: { email: FIXTURE_SECOND_STEP.captcha, password },
    status: 200,
  },
  {
    what: "a first password",
    path: loginPath,
    body: { email: FIXTURE_FIRST_PASSWORD.email, password },
    status: 200,
  },
  {
    what: "a throttled sign-in",
    path: loginPath,
    body: { email: FIXTURE_THROTTLED.withWait, password },
    status: 429,
  },
  {
    what: "a second factor",
    path: twoFactorPath,
    body: { challengeToken, code: FIXTURE_SECOND_STEP.code },
    status: 200,
  },
  {
    what: "a wrong code",
    path: twoFactorPath,
    body: { challengeToken, code: "000000" },
    status: 401,
  },
  { what: "passkey options", path: passkeyOptionsPath, body: { challengeToken }, status: 200 },
  {
    what: "passkey options with no challenge",
    path: passkeyOptionsPath,
    body: { challengeToken: "x" },
    status: 401,
  },
  { what: "a refresh", path: refreshPath, cookie: `${refresh}=fixture-refresh-token`, status: 200 },
  { what: "a refresh with no token", path: refreshPath, status: 401 },
  { what: "a sign-out", path: logoutPath, status: 200 },
  { what: "who I am", path: mePath, method: "GET", cookie: signedIn, status: 200 },
  { what: "who I am, signed out", path: mePath, method: "GET", status: 401 },
  {
    what: "a password too short",
    path: mePath,
    method: "PATCH",
    cookie: firstPassword,
    body: { currentPassword: password, newPassword: "short" },
    status: 422,
  },
  {
    what: "a wrong current password",
    path: mePath,
    method: "PATCH",
    cookie: firstPassword,
    body: { currentPassword: "x", newPassword: "long enough" },
    status: 401,
  },
  {
    what: "a replaced password",
    path: mePath,
    method: "PATCH",
    cookie: firstPassword,
    body: { currentPassword: password, newPassword: "long enough" },
    status: 200,
  },
  { what: "what I may do", path: accessPath, method: "GET", cookie: signedIn, status: 200 },
  {
    what: "what I may do elsewhere",
    path: accessPath,
    method: "GET",
    cookie: signedIn,
    workspace: "ws-south",
    status: 200,
  },
  {
    what: "what I may do where I am not a member",
    path: accessPath,
    method: "GET",
    cookie: signedIn,
    workspace: "ws-closed",
    status: 403,
  },
  { what: "my workspaces", path: workspacesPath, method: "GET", cookie: signedIn, status: 200 },
  { what: "my workspaces, signed out", path: workspacesPath, method: "GET", status: 401 },
  { what: "a reset link", path: passwordResetPath, body: { email }, status: 200 },
  {
    what: "a throttled reset link",
    path: passwordResetPath,
    body: { email: FIXTURE_THROTTLED.withWait },
    status: 429,
  },
  {
    what: "a new password",
    path: passwordResetCompletePath,
    body: { token: FIXTURE_RESET_TOKEN, password: "long enough" },
    status: 200,
  },
  {
    what: "a spent link",
    path: passwordResetCompletePath,
    body: { token: "x", password: "long enough" },
    status: 400,
  },
  {
    what: "a new password too short",
    path: passwordResetCompletePath,
    body: { token: FIXTURE_RESET_TOKEN, password: "short" },
    status: 422,
  },
  { what: "a step-up", path: stepUpPath, cookie: signedIn, body: { password }, status: 200 },
  {
    what: "a step-up with a wrong password",
    path: stepUpPath,
    cookie: signedIn,
    body: { password: "x" },
    status: 400,
  },
  { what: "a step-up, signed out", path: stepUpPath, body: { password }, status: 401 },
  {
    what: "passkey options for a step-up",
    path: stepUpPasskeyOptionsPath,
    cookie: signedIn,
    status: 200,
  },
  {
    what: "a step-up with a passkey",
    path: stepUpPath,
    cookie: signedIn,
    body: {
      webauthn: {
        authToken: "fixture-passkey-token",
        response: { id: FIXTURE_SECOND_STEP.passkey },
      },
    },
    status: 200,
  },
  {
    what: "a step-up with a passkey that is not the operator's",
    path: stepUpPath,
    cookie: signedIn,
    body: { webauthn: { authToken: "fixture-passkey-token", response: { id: "other" } } },
    status: 400,
  },
];

async function answer({ path, method, body, cookie, workspace }: Exchange) {
  const headers = new Headers();
  if (cookie) headers.set("cookie", cookie);
  if (workspace) headers.set(CONFIG.workspaceHeader, workspace);
  const response = await fixtureUpstream(CONFIG, path, {
    method: method ?? "POST",
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  assert.ok(response, `the fixture backend does not answer ${path}`);
  return { status: response.status, body: (await response.json()) as unknown };
}

for (const exchange of EXCHANGES) {
  test(`the contract describes the fixture's answer to ${exchange.what}`, async () => {
    const { status, body } = await answer(exchange);
    assert.equal(status, exchange.status);
    assert.deepEqual(
      answerOffences("quarkino", exchange.method ?? "POST", exchange.path, status, body),
      [],
    );
  });
}

const DATA = [
  // Next drops the trailing slash the contract writes, so the server asks without it.
  { what: "the menu", method: "GET", asked: "/admin/navigation", path: "/admin/navigation/" },
  { what: "the inbox", method: "GET", asked: "/me/notifications", path: "/me/notifications" },
  {
    what: "a notice read",
    method: "POST",
    asked: "/me/notifications/read",
    path: "/me/notifications/read",
    body: { ids: ["n1"] },
  },
  {
    what: "a screen's list",
    method: "GET",
    asked: "/admin/currencies?page=1&pageSize=25",
    path: listCurrencies.path,
  },
  {
    what: "a screen's write",
    method: "PATCH",
    asked: "/admin/currencies/EUR",
    path: updateCurrency.path,
    body: { name: "The euro" },
  },
] as const;

for (const { what, method, asked, path, ...rest } of DATA) {
  test(`the contract describes the fixture's answer to ${what}, and it needs a session`, async () => {
    const ask = (cookie: string) =>
      fixtureFetch(CONFIG)(new URL(asked, CONFIG.baseUrl), {
        method,
        headers: { cookie, "accept-language": "fa" },
        ...("body" in rest ? { body: JSON.stringify(rest.body) } : {}),
      });
    const response = await ask(signedIn);
    assert.equal(response.status, 200);
    assert.deepEqual(answerOffences("quarkino", method, path, 200, await response.json()), []);
    // Whoever has just replaced their first password is on that sign-in's token.
    assert.equal((await ask(firstPassword)).status, 200);
    assert.equal((await ask("")).status, 401);
  });
}

test("a first password replaced in one session is still owed in another", async () => {
  const signIn = async () => {
    const response = await fixtureUpstream(CONFIG, loginPath, {
      method: "POST",
      body: JSON.stringify({ email: FIXTURE_FIRST_PASSWORD.email, password }),
    });
    const cookie = response?.headers.get("set-cookie")?.split(";")[0] ?? "";
    assert.ok(cookie.startsWith(`${access}=`));
    return cookie;
  };
  const me = async (cookie: string, body?: object) => {
    const response = await fixtureUpstream(CONFIG, mePath, {
      method: body ? "PATCH" : "GET",
      headers: { cookie },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const { admin } = (await response!.json()) as { admin: { passwordChangeRequired: boolean } };
    return admin.passwordChangeRequired;
  };
  const one = await signIn();
  const other = await signIn();
  assert.notEqual(one, other);
  assert.equal(await me(one, { currentPassword: password, newPassword: "long enough" }), false);
  assert.equal(await me(other), true);
  assert.equal(await me(one), false);
});

test("the panel's server remembers no write, and says when there is nothing to say", async () => {
  const ask = (path: string, init: RequestInit = {}) =>
    fixtureFetch(CONFIG)(new URL(path, CONFIG.baseUrl), { headers: { cookie: signedIn }, ...init });
  await ask("/admin/currencies/EUR", { method: "PATCH", body: JSON.stringify({ name: "Other" }) });
  const { name } = (await (await ask("/admin/currencies/EUR")).json()) as { name: string };
  assert.equal(name, "Euro");
  const removed = await ask("/me/security/webauthn/pk_1", { method: "DELETE" });
  assert.ok(removed.ok, `it answered ${removed.status}`);
});

test("the event stream opens for whoever is signed in, and says nothing", async () => {
  const ask = (cookie: string) =>
    fixtureFetch(CONFIG)(new URL("/realtime/sse?topics=a:1", CONFIG.baseUrl), {
      headers: { cookie },
    });
  assert.equal((await ask("")).status, 401);
  const stream = await ask(signedIn);
  assert.equal(stream.headers.get("content-type"), "text/event-stream");
  const reader = stream.body!.getReader();
  assert.equal(new TextDecoder().decode((await reader.read()).value), ": open\n\n");
  await reader.cancel();
});

test("a data call the fixtures do not know goes where it was going", async () => {
  const gone: string[] = [];
  const next = (async (input: RequestInfo | URL) => {
    gone.push(String(input));
    return Response.json({});
  }) as typeof fetch;
  const body = new Response("{}").body;
  const url = new URL("/admin/no-such-page", CONFIG.baseUrl);
  await fixtureFetch(CONFIG, next)(url, { method: "POST", body });
  assert.deepEqual(gone, ["http://fixtures.invalid/admin/no-such-page"]);
  assert.equal(body?.locked, false, "its body was read on the way");
});

test("a throttled refresh has the shape every other 429 has", async () => {
  // Quarkino now documents its 429 on every route, the refresh included, as one
  // shared answer. The panel has to survive one on a refresh, so the fixture sends it.
  const cookie = `${refresh}=${FIXTURE_THROTTLED.refreshToken}`;
  const { status, body } = await answer({ what: "", path: refreshPath, cookie, status: 429 });
  assert.equal(status, 429);
  assert.deepEqual(answerOffences("quarkino", "POST", refreshPath, status, body), []);
  assert.deepEqual(answerOffences("quarkino", "POST", loginPath, status, body), []);
});

test("every endpoint the session uses is asked something here", () => {
  // The configurations are left out: under fixtures the branding is the base's
  // own, a password's length goes unsaid, and nothing asks the backend for either.
  const paths = Object.entries(QUARKINO_ENDPOINTS)
    .filter(
      ([name]) => name.endsWith("Path") && name !== "configPath" && name !== "signInConfigPath",
    )
    .map(([, path]) => path);
  const asked = new Set(EXCHANGES.map(({ path }) => path));
  assert.ok(paths.length >= 11, "the endpoints are not being read");
  assert.deepEqual(
    paths.filter((path) => !asked.has(String(path))),
    [],
  );
});

/* ---- The check itself, on shapes that are wrong -------------------------- */

const PERSON: Schema = {
  type: "object",
  required: ["id"],
  properties: {
    id: { type: "string" },
    age: { type: ["integer", "null"] },
    role: { type: "string", enum: ["a", "b"] },
    tags: { type: "array", maxItems: 1, items: { type: "string" } },
    at: { type: "string", format: "date-time" },
    open: { type: "object", additionalProperties: true },
  },
};

test("a body the schema describes has no offences", () => {
  const body = { id: "1", age: null, role: "a", tags: ["x"], at: "2026-01-01T00:00:00Z" };
  assert.deepEqual(offences(PERSON, { ...body, open: { anything: 1 } }), []);
});

test("each way a fixture can be wrong is reported where it is", () => {
  const wrong = { displayName: "x", age: 1.5, role: "c", tags: ["x", 2], at: "yesterday" };
  assert.deepEqual(offences(PERSON, wrong), [
    "body.id: missing",
    "body.displayName: not in the contract",
    "body.age: number, not integer or null",
    'body.role: "c" is not one of its values',
    "body.tags: items over 1",
    "body.tags[1]: integer, not string",
    "body.at: not a date and time",
  ]);
});

test("a reference is followed, and a choice has to match", () => {
  const schemas = { Person: PERSON };
  assert.deepEqual(offences({ $ref: "#/components/schemas/Person" }, {}, schemas), [
    "body.id: missing",
  ]);
  const choice: Schema = { anyOf: [{ type: "string" }, { type: "null" }] };
  assert.deepEqual(offences(choice, null), []);
  assert.deepEqual(offences(choice, 1), ["body: matches 0 branches of its anyOf"]);
  // An object that may be missing is still held to its own keys, once.
  const maybe = { anyOf: [PERSON, { type: "null" }] };
  assert.deepEqual(offences(maybe, { id: "1" }), []);
  assert.deepEqual(offences(maybe, { id: "1", extra: 1 }), [
    "body: matches 0 branches of its anyOf",
  ]);
});

test("a map's keys are held to their own rule", () => {
  const texts = {
    type: "object",
    propertyNames: { pattern: "^[a-z]{2}$" },
    additionalProperties: { type: "string" },
  };
  assert.deepEqual(offences(texts, { fa: "a", en: "b" }), []);
  assert.deepEqual(offences(texts, { Persian: "a" }), [
    "body, its key Persian: does not match ^[a-z]{2}$",
  ]);
});

test("what the contract only describes may be anything, and what it types may not", () => {
  const open = { description: "A string or a map, by the kind beside it." };
  assert.deepEqual(offences(open, { any: { thing: 1 } }), []);
  assert.deepEqual(offences(open, "text"), []);
  assert.deepEqual(offences({ ...open, type: "object" }, { any: 1 }), [
    "body.any: not in the contract",
  ]);
});

test("a keyword the check cannot read stops it", () => {
  assert.throws(() => offences({ type: "number", multipleOf: 2 }, 4), /multipleOf/);
});

test("an operation, a status or a shape the contract lacks is an offence", () => {
  assert.match(answerOffences("quarkino", "GET", "/nowhere", 200, {})[0]!, /not in the contract/);
  assert.match(answerOffences("quarkino", "GET", mePath, 418, {})[0]!, /does not document a 418/);
});
