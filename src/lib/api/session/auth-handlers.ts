import "server-only";
import { NextResponse, type NextRequest } from "next/server";

import { usingFixtures } from "../fixtures";
import { fixtureUpstream } from "../fixtures/upstream";
import { quarkinoAdapter } from "../adapters/quarkino";
import { TRANSPORT_ERROR, withRetryAfter, type AppError } from "../app-error";
import { LOCALE_COOKIE, panelLocale } from "@/i18n/config";
import { readAccess, readSession } from "./capabilities";
import {
  PASSKEY_COOKIE,
  PASSWORD_RESET_COOKIE,
  PASSWORD_RESET_SECONDS,
  REFRESH_COOKIE,
  RETURN_TO_COOKIE,
  SESSION_COOKIE,
  STEP_UP_COOKIE,
  TWO_FACTOR_COOKIE,
  TWO_FACTOR_SECONDS,
  clearSession,
  safeReturnPath,
  sessionCookieOptions,
} from "./cookies";

import { backendConfig, type BackendConfig } from "./backend";
import { isFinalRefusal } from "./refresh";
import { sharedCall } from "./shared-refresh";
import {
  TWO_FACTOR_EXPIRED,
  isRecord,
  readPasskeyOptions,
  readUpstreamSignIn,
  type SignInAnswer,
} from "./sign-in";
import {
  callerAddress,
  credentialHeaders,
  refreshRequestInit,
  routeError,
  upstreamCookieValues,
  type HeldCredentials,
  requestedWorkspace,
  workspaceHeaders,
} from "./forward";

/**
 * The backend-for-frontend seam. **No token crosses this boundary outward.**
 *
 * This lives under `src/lib/api/` rather than in the route file for the reason
 * `check-api-boundary.mjs` gave when it rejected the first version: this is the
 * code that knows which backend is answering, and that knowledge belongs behind
 * the adapter line. The route handler above it is a dispatcher with no opinion.
 *
 * Quarkino sets its own HttpOnly cookies — on **its** origin, which a panel on
 * another origin cannot make the browser send. So its cookie values are kept
 * in two HttpOnly cookies of ours and replayed from here; the browser never
 * holds the backend's credential. Every *data* request takes the same route
 * through `/api/backend/…` (`data-proxy.ts`), for the same reason.
 */

/** The backend's one answer to a link that is unknown, expired or spent. */
const RESET_INVALID = "auth.password_reset_invalid";

const ACTIONS = new Set([
  "login",
  "two-factor",
  "logout",
  "refresh",
  "me",
  "access",
  "step-up",
  "password",
  "password-reset",
  "password-reset-complete",
  "passkey-options",
  "step-up-passkey-options",
  "no-script",
]);

export async function handleAuthAction(
  request: NextRequest,
  action: string,
): Promise<NextResponse> {
  if (!ACTIONS.has(action)) return notFound();
  // Before the backend is asked about: it answers nothing, configured or not.
  if (action === "no-script") return request.method === "POST" ? noScript(request) : notFound();

  const config = backendConfig();
  if (!config) return unconfigured();

  switch (action) {
    case "login":
      return request.method === "POST" ? login(request, config) : notFound();
    case "two-factor":
      return request.method === "POST" ? twoFactor(request, config) : notFound();
    case "step-up":
      return request.method === "POST" ? stepUp(request, config) : notFound();
    case "passkey-options":
      return request.method === "POST" ? passkeyOptions(request, config) : notFound();
    case "step-up-passkey-options":
      return request.method === "POST" ? stepUpPasskeyOptions(request, config) : notFound();
    case "password":
      return request.method === "POST" ? changePassword(request, config) : notFound();
    case "password-reset":
      return request.method === "POST" ? requestPasswordReset(request, config) : notFound();
    case "password-reset-complete":
      return request.method === "POST" ? completePasswordReset(request, config) : notFound();
    case "refresh":
      return request.method === "POST" ? refresh(request, config) : notFound();
    case "logout":
      return request.method === "POST" ? logout(request, config) : notFound();
    case "me":
      return request.method === "GET" ? me(request, config) : notFound();
    case "access":
      return request.method === "GET" ? access(request, config) : notFound();
    default:
      return notFound();
  }
}

/* ---- Actions ------------------------------------------------------------ */

/** What a sign-in may carry, and nothing else the page happened to post. */
const CREDENTIALS = ["email", "password", "powPrefix", "powSolution"];

async function login(request: NextRequest, config: BackendConfig) {
  const credentials = pickStrings(await readJson(request), CREDENTIALS);
  if (!credentials.email || !credentials.password) return badRequest();

  const upstream = await callUpstream(
    config,
    request.headers,
    config.loginPath,
    jsonPost(credentials, deviceOf(request)),
  );
  if (!upstream.ok) return await failure(upstream);

  // The upstream body is *not* forwarded: `readUpstreamSignIn` reads which of
  // the three answers it is, and each is answered in the panel's own words.
  const said = readUpstreamSignIn(await parseUpstream(upstream));
  switch (said?.kind) {
    case "signed-in":
      return signedIn(request, config, upstream);
    case "two-factor": {
      const response = answer({ step: "two-factor" });
      response.cookies.set(
        TWO_FACTOR_COOKIE,
        said.challengeToken,
        sessionCookieOptions(TWO_FACTOR_SECONDS),
      );
      return response;
    }
    case "proof":
      return answer({ step: "proof", challenge: said.challenge });
    case "captcha":
      return answer({ step: "captcha" });
    default:
      return appErrorResponse(TRANSPORT_ERROR.MALFORMED, 502);
  }
}

/**
 * The second half of a sign-in: the code, with the challenge the first half
 * left in our cookie.
 *
 * A refused code leaves the challenge alone, because the backend does: it is
 * spent by a success and by nothing else, so the operator types the next code
 * rather than the password again.
 */
async function twoFactor(request: NextRequest, config: BackendConfig) {
  const body = await readJson(request);
  const { code } = pickStrings(body, ["code"]);
  const passkey = isRecord(body) && isRecord(body.passkey) ? body.passkey : null;
  if (!code && !passkey) return badRequest();

  const challengeToken = request.cookies.get(TWO_FACTOR_COOKIE)?.value;
  const authToken = request.cookies.get(PASSKEY_COOKIE)?.value;
  if (!challengeToken || (passkey && !authToken)) return appErrorResponse(TWO_FACTOR_EXPIRED, 401);

  const upstream = await callUpstream(
    config,
    request.headers,
    config.twoFactorPath,
    // The browser's answer is passed on as it is: what is in it is between the
    // passkey and the backend, which checks every part.
    jsonPost(
      passkey
        ? { challengeToken, webauthn: { authToken, response: passkey } }
        : { challengeToken, code },
      deviceOf(request),
    ),
  );
  if (!upstream.ok) return await failure(upstream);
  return signedIn(request, config, upstream);
}

/** Asks the backend what to prompt a passkey with, for the sign-in underway. */
async function passkeyOptions(request: NextRequest, config: BackendConfig) {
  const challengeToken = request.cookies.get(TWO_FACTOR_COOKIE)?.value;
  if (!challengeToken) return appErrorResponse(TWO_FACTOR_EXPIRED, 401);

  const upstream = await callUpstream(
    config,
    request.headers,
    config.passkeyOptionsPath,
    jsonPost({ challengeToken }),
  );
  // Nothing but the challenge was sent, so a 401 can only be about that.
  if (upstream.status === 401) return appErrorResponse(TWO_FACTOR_EXPIRED, 401);
  if (!upstream.ok) return await failure(upstream);

  const asked = readPasskeyOptions(await parseUpstream(upstream));
  if (!asked) return appErrorResponse(TRANSPORT_ERROR.MALFORMED, 502);
  const response = NextResponse.json({ options: asked.options }, { status: 200 });
  response.cookies.set(PASSKEY_COOKIE, asked.token, sessionCookieOptions(TWO_FACTOR_SECONDS));
  return response;
}

/**
 * A sign-in that succeeded: the credentials kept, and where to go next.
 *
 * Who signed in is not in the answer. The page that follows is a full
 * navigation, and the server reads the session for it (`readServerSession`).
 */
function signedIn(request: NextRequest, config: BackendConfig, upstream: Response) {
  const response = answer({
    step: "done",
    returnTo: safeReturnPath(request.cookies.get(RETURN_TO_COOKIE)?.value),
  });
  if (!storeCredentials(config, upstream, response)) {
    // A 200 with no session in it. Sent on, the operator would land on a page
    // that sends them straight back here with nothing said.
    return appErrorResponse(TRANSPORT_ERROR.MALFORMED, 502);
  }
  response.cookies.set(RETURN_TO_COOKIE, "", sessionCookieOptions(0));
  response.cookies.set(TWO_FACTOR_COOKIE, "", sessionCookieOptions(0));
  response.cookies.set(PASSKEY_COOKIE, "", sessionCookieOptions(0));
  return response;
}

/** Kept only when it worked: a refusal or a 429 is asked again by the next caller. */
const sharedRefresh = sharedCall<Response>({ keep: (upstream) => upstream.ok });

const answer = (body: SignInAnswer) => NextResponse.json(body, { status: 200 });

async function refresh(request: NextRequest, config: BackendConfig) {
  const held = heldCredentials(request);
  // No refresh token is not a refresh that might work; it is a session that is
  // already over. Asking the backend would only produce the same answer later.
  if (!held.refresh) {
    const response = appErrorResponse("UNAUTHORIZED", 401);
    clearSession(response.cookies);
    return response;
  }

  // One upstream call per refresh token, however many tabs asked with it: a
  // second rotation of the same token reads as theft and ends the session.
  // Each caller reads its own copy of the one answer.
  const refreshToken = held.refresh;
  const upstream = (
    await sharedRefresh(refreshToken, () =>
      callUpstream(
        config,
        request.headers,
        config.refreshPath,
        refreshRequestInit(config, held, deviceOf(request)),
      ),
    )
  ).clone();

  if (!upstream.ok) {
    // A refresh that is refused is a session that is over. Clearing here rather
    // than waiting for the client to ask again means the next navigation goes to
    // sign-in instead of retrying with a credential that is known dead.
    const response = await failure(upstream);
    // **Only a refusal.** A 429 or a 5xx says nothing about whether the
    // credential is good. Clearing on those turned "slow down", and every
    // restart of the backend, into a sign-out.
    if (isFinalRefusal(upstream.status)) clearSession(response.cookies);
    return response;
  }

  const response = NextResponse.json({ ok: true }, { status: 200 });
  storeCredentials(config, upstream, response);
  return response;
}

/**
 * The operator proving again that it is them, before a write that asks.
 *
 * Its own action rather than a data call because the answer is a cookie, and
 * the data route drops those on purpose. The body names the proof as well;
 * that part stops here.
 */
async function stepUp(request: NextRequest, config: BackendConfig) {
  const body = await readJson(request);
  const proof = pickStrings(body, ["password", "code"]);
  const passkey = isRecord(body) && isRecord(body.passkey) ? body.passkey : null;
  if (!proof.password && !proof.code && !passkey) return badRequest();
  // The token the options were asked with stays on this server, as at sign-in.
  const authToken = request.cookies.get(PASSKEY_COOKIE)?.value;
  if (passkey && !authToken) return appErrorResponse(TWO_FACTOR_EXPIRED, 401);

  const upstream = await callUpstream(
    config,
    request.headers,
    config.stepUpPath,
    asOperator(
      request,
      config,
      passkey ? { webauthn: { authToken: authToken!, response: passkey } } : proof,
    ),
  );
  if (!upstream.ok) return await failure(upstream);

  const { stepUp: granted } = upstreamCookieValues(
    upstream.headers.getSetCookie?.() ?? [],
    config.cookieNames,
  );
  // Said to be granted with nothing to show for it: the write would only ask
  // again, and the operator would answer the same question for ever.
  if (!granted) return appErrorResponse(TRANSPORT_ERROR.MALFORMED, 502);
  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.cookies.set(STEP_UP_COOKIE, granted, sessionCookieOptions());
  if (passkey) response.cookies.set(PASSKEY_COOKIE, "", sessionCookieOptions(0));
  return response;
}

/**
 * What to prompt a passkey with, to prove again that it is the operator. The
 * token that goes with it is kept in our cookie, never handed to the browser.
 */
async function stepUpPasskeyOptions(request: NextRequest, config: BackendConfig) {
  const upstream = await callUpstream(
    config,
    request.headers,
    config.stepUpPasskeyOptionsPath,
    asOperator(request, config, {}),
  );
  if (!upstream.ok) return await failure(upstream);

  const asked = readPasskeyOptions(await parseUpstream(upstream));
  if (!asked) return appErrorResponse(TRANSPORT_ERROR.MALFORMED, 502);
  const response = NextResponse.json({ options: asked.options }, { status: 200 });
  response.cookies.set(PASSKEY_COOKIE, asked.token, sessionCookieOptions(TWO_FACTOR_SECONDS));
  return response;
}

/**
 * The operator replacing their own password.
 *
 * The backend keeps the session that asks and ends every other one, so there
 * are no new credentials to keep.
 */
async function changePassword(request: NextRequest, config: BackendConfig) {
  const change = pickStrings(await readJson(request), ["currentPassword", "newPassword"]);
  if (!change.currentPassword || !change.newPassword) return badRequest();

  const upstream = await callUpstream(config, request.headers, config.mePath, {
    ...asOperator(request, config, change),
    method: "PATCH",
  });
  if (!upstream.ok) return await failure(upstream);
  return NextResponse.json({ ok: true }, { status: 200 });
}

/**
 * Asks for a link. The answer is the same whether or not the address belongs
 * to anybody, and the panel adds nothing to it.
 */
async function requestPasswordReset(request: NextRequest, config: BackendConfig) {
  const wanted = pickStrings(await readJson(request), ["email"]);
  if (!wanted.email) return badRequest();
  const upstream = await callUpstream(
    config,
    request.headers,
    config.passwordResetPath,
    jsonPost(wanted, languageOf(request)),
  );
  if (!upstream.ok) return await failure(upstream);
  return NextResponse.json({ ok: true }, { status: 200 });
}

/**
 * Where an auth form lands if the browser sends it without the page's script.
 *
 * The forms cannot be used before the script runs, so this is the second line:
 * their method is POST, so nothing they hold reaches an address, and this
 * reads none of it. The body is never opened, nothing is logged, and the
 * browser goes back to the page it came from, by path alone, where the form
 * works now that the script has had another chance.
 */
function noScript(request: NextRequest): NextResponse {
  let from: string | undefined;
  try {
    from = new URL(request.headers.get("referer") ?? "").pathname;
  } catch {
    from = undefined;
  }
  return new NextResponse(null, {
    status: 303,
    headers: { location: safeReturnPath(from, "/signin"), "cache-control": "no-store" },
  });
}

/**
 * The address in the email. Moves the token into a cookie and goes on to the
 * form, so the address bar, the history and any referrer hold nothing.
 */
export function openPasswordResetLink(token: string): NextResponse {
  const response = new NextResponse(null, {
    status: 303,
    headers: {
      // Relative on purpose: behind a proxy the server does not know the
      // origin the browser used.
      location: "/reset-password",
      "cache-control": "no-store",
    },
  });
  response.cookies.set(PASSWORD_RESET_COOKIE, token, sessionCookieOptions(PASSWORD_RESET_SECONDS));
  return response;
}

/** Spends the link. The backend ends every session the account has. */
async function completePasswordReset(request: NextRequest, config: BackendConfig) {
  const { password } = pickStrings(await readJson(request), ["password"]);
  if (!password) return badRequest();

  const token = request.cookies.get(PASSWORD_RESET_COOKIE)?.value;
  if (!token) return appErrorResponse("BAD_REQUEST", 400, RESET_INVALID);

  const upstream = await callUpstream(
    config,
    request.headers,
    config.passwordResetCompletePath,
    jsonPost({ token, password }, languageOf(request)),
  );
  if (!upstream.ok) {
    const response = await failure(upstream);
    // A password the policy refused leaves the link good for another try. A
    // link the backend does not honour is not worth keeping.
    const { error } = (await response.clone().json()) as { error: AppError };
    if (error.key === RESET_INVALID) {
      response.cookies.set(PASSWORD_RESET_COOKIE, "", sessionCookieOptions(0));
    }
    return response;
  }

  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.cookies.set(PASSWORD_RESET_COOKIE, "", sessionCookieOptions(0));
  // Whoever was signed in here is not any more, and with the cookie left the
  // sign-in page would send them into a panel that refuses everything.
  clearSession(response.cookies);
  return response;
}

async function logout(request: NextRequest, config: BackendConfig) {
  // Told to the backend first, so a network failure does not leave the operator
  // looking signed out while the session is still live on the server.
  await callUpstream(config, request.headers, config.logoutPath, {
    method: "POST",
    headers: credentialHeaders(config, heldCredentials(request), "logout"),
  }).catch(() => undefined);

  const response = NextResponse.json({ ok: true }, { status: 200 });
  clearSession(response.cookies);
  return response;
}

async function me(request: NextRequest, config: BackendConfig) {
  const upstream = await callUpstream(config, request.headers, config.mePath, {
    method: "GET",
    headers: credentialHeaders(config, heldCredentials(request), "access"),
  });

  if (!upstream.ok) return await failure(upstream);

  const session = readSession(await parseUpstream(upstream), config.name);
  return NextResponse.json({ session }, { status: 200 });
}

/** What the operator may do in the workspace this request names. */
async function access(request: NextRequest, config: BackendConfig) {
  const workspace = workspaceHeaders(config, requestedWorkspace(request.headers));
  if (!workspace) return await failure(routeError("FORBIDDEN", 403));
  const upstream = await callUpstream(config, request.headers, config.accessPath, {
    method: "GET",
    headers: { ...workspace, ...credentialHeaders(config, heldCredentials(request), "access") },
  });

  if (!upstream.ok) return await failure(upstream);
  return NextResponse.json({ access: readAccess(await parseUpstream(upstream)) }, { status: 200 });
}

/* ---- Plumbing ----------------------------------------------------------- */

/** Longer than any browser's, and short enough that a header cannot carry a payload. */
const DEVICE_LENGTH = 512;

/**
 * The browser a session is opened or renewed from, for the backend to label it.
 *
 * Sent to the calls that make a session and to nothing else. Without it every
 * session was recorded as the panel's own server ("node"): an operator's list
 * of devices showed the same unnamed row six times, and one could not be told
 * from another before ending it.
 */
export function deviceOf(request: Pick<NextRequest, "headers">): Record<string, string> {
  const agent = request.headers.get("user-agent")?.slice(0, DEVICE_LENGTH);
  return agent ? { "user-agent": agent } : {};
}

/**
 * One call to the backend, for whoever is asking.
 *
 * `caller` is the headers of the request being answered, and it is not
 * optional: the backend counts failed sign-ins and blocks addresses, and a
 * call without it is counted against every operator at once.
 */
export async function callUpstream(
  config: BackendConfig,
  caller: Headers,
  path: string,
  init: RequestInit,
): Promise<Response> {
  // Only the last hop is swapped. Everything after this — `readSession`,
  // `storeCredentials`, the cookie options — is the same code on both paths,
  // which is what makes the rule (the browser never holds a token) as true
  // under fixtures as it is against a server. A fixture path that returned a
  // session directly would be a path where that rule is untested.
  if (usingFixtures()) {
    const fixture = await fixtureUpstream(config, path, init);
    // `null` means a path the fixtures do not know: fall through rather than
    // invent an answer, so a routing mistake stays a routing mistake.
    if (fixture) return fixture;
  }
  try {
    const headers = new Headers(init.headers);
    for (const [name, value] of Object.entries(callerAddress(config, caller))) {
      headers.set(name, value);
    }
    return await fetch(new URL(path, config.baseUrl), { ...init, headers, cache: "no-store" });
  } catch {
    // A backend that did not answer is a failure like any other, in the shape
    // every caller already reads. Thrown, it was a 500 with an HTML body, and
    // the sign-in form could only say "something went wrong".
    return routeError(TRANSPORT_ERROR.NETWORK, 502);
  }
}

/**
 * The credentials the panel holds for this operator, read from its own cookies.
 *
 * The values live in cookies of ours, from which `credentialHeaders`
 * in `forward.ts` builds the outbound credential. Until the session proxy the cookie scheme kept only
 * a marker — `"1"` — in the session cookie and forwarded the backend's own
 * cookies to the browser, so every server-side call to Quarkino presented
 * `access_token=1`. The fixtures accepted any cookie at all, which is how it
 * survived.
 */
export function heldCredentials(request: NextRequest): HeldCredentials {
  return {
    access: request.cookies.get(SESSION_COOKIE)?.value || undefined,
    refresh: request.cookies.get(REFRESH_COOKIE)?.value || undefined,
    stepUp: request.cookies.get(STEP_UP_COOKIE)?.value || undefined,
  };
}

/**
 * Takes the credentials out of an upstream response and into our cookies.
 *
 * The one place in the codebase that touches a raw token. Everything else —
 * every hook, every screen, every adapter — deals in sessions and capabilities.
 * Answers whether there was a session to keep.
 */
function storeCredentials(
  config: BackendConfig,
  upstream: Response,
  response: NextResponse,
): boolean {
  // The backend's cookies are read and **not** forwarded. Forwarded, they land
  // on the panel's origin under the backend's names and attributes — a
  // `Domain` for another host is dropped by the browser, a `Path` scoped to
  // the backend's route never matches the panel's — and the browser would be
  // holding the backend's own credential, which is the one thing the design says it
  // must not. Kept in our cookies, they are replayed server-side.
  const values = upstreamCookieValues(upstream.headers.getSetCookie?.() ?? [], config.cookieNames);
  if (values.access) response.cookies.set(SESSION_COOKIE, values.access, sessionCookieOptions());
  if (values.refresh) {
    response.cookies.set(REFRESH_COOKIE, values.refresh, sessionCookieOptions());
  }
  // A sign-in counts as a recent proof, so the first write does not ask.
  if (values.stepUp) response.cookies.set(STEP_UP_COOKIE, values.stepUp, sessionCookieOptions());
  return values.access !== undefined;
}

export async function parseUpstream(response: Response): Promise<unknown> {
  const text = await response.clone().text();
  if (text === "") return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function jsonPost(
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
): RequestInit {
  return {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
  };
}

/**
 * A write by the signed-in operator, answered in the language of the panel.
 *
 * The language matters here and not at sign-in, whose refusals the panel words
 * itself: what a password must have is the backend's own sentence.
 */
function asOperator(
  request: NextRequest,
  config: BackendConfig,
  body: Record<string, unknown>,
): RequestInit {
  return jsonPost(body, {
    ...languageOf(request),
    ...credentialHeaders(config, heldCredentials(request), "access"),
  });
}

function languageOf(request: NextRequest): Record<string, string> {
  return {
    "accept-language": panelLocale(
      request.cookies.get(LOCALE_COOKIE)?.value,
      request.headers.get("accept-language"),
    ),
  };
}

/** The named members of `body` that are non-empty strings. */
function pickStrings(body: unknown, names: readonly string[]): Record<string, string> {
  const from = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  return Object.fromEntries(
    names.flatMap((name) => {
      const value = from[name];
      return typeof value === "string" && value !== "" ? [[name, value]] : [];
    }),
  );
}

async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function failure(upstream: Response): Promise<NextResponse> {
  /**
   * The upstream body **is** read, and turned into an `AppError` by the
   * allowlist — so whatever it contained (a stack trace, an internal host) is
   * dropped rather than forwarded, and the backend's own error *code* survives.
   *
   * It used to pass `null` here while the comment said otherwise. The effect
   * was invisible and total: every upstream failure normalised to
   * `MALFORMED_RESPONSE` with an empty message, so `SIGN_IN_MESSAGE_KEY` —
   * the whole table mapping `UNAUTHORIZED` and `TOO_MANY_REQUESTS` and the
   * rest onto sentences an operator can act on — never matched anything, and
   * every failed sign-in read "Something went wrong. Try again."
   *
   * Found by an E2E typing a wrong password and reading the screen. No gate
   * could see it: the types were right, the allowlist was right, and the only
   * wrong thing was an argument.
   */
  const error: AppError = withRetryAfter(
    quarkinoAdapter.toAppError(await parseUpstream(upstream), upstream.status, ""),
    // The header, parsed and capped into a number, is the only part of it that
    // crosses: the browser gets how long, never the header's own text.
    upstream.headers.get("retry-after"),
  );
  return NextResponse.json({ error }, { status: upstream.status });
}

/**
 * Every error this route returns is a complete `AppError`.
 *
 * The `message` is empty rather than absent, and that is not a detail: the
 * client checks `isAppError` before trusting a payload, and an object missing
 * one of the three required fields falls through to a generic message — so a
 * precisely-coded failure arrives on screen as "something went wrong". Found by
 * submitting the form with no backend configured and reading what appeared.
 *
 * Empty rather than English because the words belong to the message catalogue;
 * the client maps the **code** to a key, which is `data-layer`'s rule.
 */
function appErrorResponse(code: string, status: number, key?: string): NextResponse {
  const error: AppError = { code, message: "", status, ...(key ? { key } : {}) };
  return NextResponse.json({ error }, { status });
}

function notFound() {
  return appErrorResponse("NOT_FOUND", 404);
}

function badRequest() {
  return appErrorResponse(TRANSPORT_ERROR.MALFORMED, 400);
}

function unconfigured() {
  // A fork that has not set a backend is a supported state, not an error to
  // hide. Saying so plainly beats pretending the backend is down.
  return appErrorResponse("BACKEND_NOT_CONFIGURED", 503);
}
