/**
 * The session cookies, and the only place their names and flags are written.
 *
 * These are **our** cookies, set by the panel's own server, not the backend's.
 * That distinction is the whole of the architecture: Quarkino issues HttpOnly
 * cookies on **its** origin, which a panel on another origin cannot make the
 * browser send. So their values are held here — on our server — and attached
 * to the outbound request there. The browser holds no backend credential.
 *
 * Every flag below is load-bearing. None of them is a default.
 *
 * Deliberately **not** marked `server-only`: `proxy.ts` imports the names and
 * `safeReturnPath` from here, and it is a separate bundle rather than part of
 * the server component graph. Nothing in this file is a secret either — it is
 * names, flags and a path validator. The `server-only` guard belongs on
 * whatever actually reads a token, which is `auth-handlers.ts`.
 */

/** Structurally typed rather than importing Next's internal cookie type. */
interface MutableCookies {
  set(name: string, value: string, options: CookieOptions): unknown;
}

/**
 * Prefixed with `__Host-` where the platform allows it.
 *
 * `__Host-` is enforced by the browser, not by us: a cookie with that prefix is
 * rejected unless it is Secure, has no Domain, and has Path=/. That makes it
 * impossible for a subdomain — including one an attacker gets a foothold on —
 * to set a cookie the panel would then read as its own session.
 *
 * Dropped in development because `__Host-` also requires Secure, and localhost
 * is not https. The name changes with it so a dev cookie can never be mistaken
 * for a production one.
 */
const secureContext = process.env.NODE_ENV === "production" && !cookiesOverHttp();

/**
 * A production build served over plain http, for one browser's sake.
 *
 * The browser suites run `npm start` on `http://localhost`. Chromium and
 * Firefox treat localhost as a secure context and keep a `Secure` cookie there;
 * WebKit does not, so every WebKit test that needed a session ran signed out,
 * and 42 of the engines job's failures were the sign-in page read as something
 * else.
 *
 * Honoured only beside `API_FIXTURES=1`. A server answering from fixtures has
 * no real session to protect, and a production deployment that set this flag
 * by mistake still gets `Secure` and `__Host-`. Only the engines run sets it,
 * so the Chromium suites go on signing in through the real prefix and flags,
 * and a change that breaks those rules still fails a sign-in there.
 */
export function cookiesOverHttp(env: Record<string, string | undefined> = process.env): boolean {
  return env.API_FIXTURES === "1" && env.SESSION_COOKIES_OVER_HTTP === "1";
}

export const SESSION_COOKIE = secureContext ? "__Host-panel_session" : "panel_session";
export const REFRESH_COOKIE = secureContext ? "__Host-panel_refresh" : "panel_refresh";

/**
 * Where the operator was going before they were sent to sign in.
 *
 * A cookie rather than a query parameter. `?next=/some/path` is the ordinary
 * way to do this and it is an open-redirect waiting to happen — the value is
 * attacker-controlled, ends up in browser history, and gets copied into
 * referrers. Here it never leaves our own server, and it is still validated on
 * the way out because a cookie set by an earlier version of the code is not
 * automatically trustworthy either.
 */
export const RETURN_TO_COOKIE = secureContext ? "__Host-panel_return_to" : "panel_return_to";

/**
 * The challenge a sign-in is halfway through: the password was right and the
 * second factor is still owed.
 *
 * Kept here rather than handed to the page for the reason the session is: it
 * is half a credential, and nothing the page does needs to read it. It lives
 * as long as the backend honours it, five minutes.
 */
export const TWO_FACTOR_COOKIE = secureContext ? "__Host-panel_two_factor" : "panel_two_factor";
export const TWO_FACTOR_SECONDS = 300;

/** The backend's own half of a passkey prompt, kept as the challenge above is. */
export const PASSKEY_COOKIE = secureContext ? "__Host-panel_passkey" : "panel_passkey";

/**
 * The backend's proof that the operator re-authenticated a moment ago.
 *
 * Kept for as long as the browser session, not for as long as the proof lasts:
 * the backend decides when it is stale and says so, and the panel asks again.
 */
export const STEP_UP_COOKIE = secureContext ? "__Host-panel_step_up" : "panel_step_up";

/**
 * The token out of a password reset link, between opening it and spending it.
 *
 * The backend puts it in the address, where it would stay in the history and
 * travel in referrers. It is moved here as soon as the link is opened, and
 * kept as long as the backend honours it, thirty minutes.
 */
export const PASSWORD_RESET_COOKIE = secureContext
  ? "__Host-panel_password_reset"
  : "panel_password_reset";
export const PASSWORD_RESET_SECONDS = 1800;

export interface CookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax" | "strict";
  path: string;
  maxAge?: number;
}

/**
 * `sameSite: "lax"` rather than `strict`.
 *
 * Strict would break every arrival from outside the panel — a link in an
 * alerting email, an OIDC provider's redirect back — by withholding the cookie
 * on the first request, so the operator lands signed out and signs in again.
 * Lax withholds it on cross-site *writes*, which is the CSRF case that matters,
 * and sends it on top-level navigation, which is the case that must work.
 */
export function sessionCookieOptions(maxAge?: number): CookieOptions {
  return {
    httpOnly: true,
    secure: secureContext,
    sameSite: "lax",
    path: "/",
    ...(maxAge === undefined ? {} : { maxAge }),
  };
}

/** Clears every session cookie. Used by sign-out and by a failed refresh. */
export function clearSession(cookies: MutableCookies): void {
  for (const name of [SESSION_COOKIE, REFRESH_COOKIE, STEP_UP_COOKIE, RETURN_TO_COOKIE]) {
    // Set to empty with maxAge 0 rather than `.delete()`: the flags have to
    // match the ones the cookie was set with or some browsers keep the
    // original, and a sign-out that leaves the session cookie in place is the
    // worst possible bug to ship.
    cookies.set(name, "", { ...sessionCookieOptions(0) });
  }
}

/**
 * Where an operator may be sent back to after signing in.
 *
 * Only a path on this origin. Anything else — an absolute URL, a
 * protocol-relative `//evil.example`, a backslash some parsers read as a slash
 * — is discarded rather than repaired, because a redirect target is exactly
 * the kind of value that should fail closed.
 */
export function safeReturnPath(value: string | undefined | null, fallback = "/"): string {
  if (!value) return fallback;
  if (!value.startsWith("/")) return fallback;
  // `//host` and `/\host` are both read as protocol-relative by some parsers.
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (value.includes("\n") || value.includes("\r")) return fallback;
  return value;
}
