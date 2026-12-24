import { NextResponse, type NextRequest } from "next/server";

import { securityConfig } from "@/config/security";
import {
  RETURN_TO_COOKIE,
  SESSION_COOKIE,
  safeReturnPath,
  sessionCookieOptions,
} from "@/lib/api/session/cookies";
import { contentSecurityPolicy, createNonce, originOf } from "@/lib/security/policy";

/**
 * Route protection, and where an operator lands after signing in.
 *
 * Named `proxy`, not `middleware`: Next 16 deprecated that filename and export
 * — *"renamed to `proxy` to clarify network boundary and routing focus"* — and
 * the runtime is now Node rather than the edge, which is not configurable.
 *
 * This is a **UX** boundary, not a security one. `security-review` draws that
 * line for capabilities and it applies here too: the middleware only knows a
 * session cookie exists, never whether it is valid, because validating it means
 * asking the backend on every navigation. The backend rejects a bad token
 * whatever this file thinks — what this file prevents is an operator seeing a
 * skeleton of a page that was never going to load.
 *
 * The corollary matters: **presence of the cookie is not authorisation.** No
 * screen may treat having got past this as permission to do anything.
 */

/**
 * Everything that must be signed in to reach.
 *
 * **Every route with an address is in one of these two lists**, and
 * `tests/gates/app-routes.test.ts` fails the build for one that is in neither.
 * That rule exists because nothing enforced it and nothing could see the
 * consequence: `/users`, `/products` and `/orders` were added in `f3a5855`,
 * were named by neither array, and were therefore reachable signed out. The
 * accessibility sweep agreed with the defect rather than reporting it — it
 * derives each route's session from these same two arrays, so it audited all
 * three signed *out*, they rendered from fixtures, and all three came back
 * green on their first run.
 */
const PROTECTED = [
  "/", // the dashboard
  "/catalog",
  "/content",
  "/engagement",
  "/commerce",
  "/system",
  "/people",
  "/data",
  "/account",
];

/**
 * Reachable signed out. Anything named by neither list is public.
 *
 * **That default is not the guarantee — the gate is**, and the two were
 * considered against each other rather than assumed. Making an unlisted route
 * *protected* instead would fail more visibly, and it would leave `PROTECTED`
 * as a list that changes nothing at runtime: a declaration nothing executes is
 * what a past bug was about, and this repository has been bitten by one. So both
 * lists stay live, and being in neither becomes impossible rather than
 * defaulting somewhere.
 */
const PUBLIC = ["/signin", "/forgot-password", "/reset-password"];

/**
 * Whether there is anything to sign in *to*.
 *
 * A fork that has not configured a backend is a supported state — the same rule
 * `BRANDING_CONFIG_URL` follows, and the same one `session/backend.ts` states.
 * With no backend there is no sign-in that can ever succeed, so protecting the
 * routes would not be security: it would be a locked door with no key, and the
 * panel would be unreachable in exactly the configuration it is meant to be
 * demoable in.
 *
 * Read from the environment directly rather than through `backendConfig()`,
 * which is `server-only` and cannot be imported here.
 */
function authenticationIsPossible(): boolean {
  return Boolean(process.env.API_BACKEND && process.env.API_BASE_URL);
}

function isProtected(pathname: string): boolean {
  if (PUBLIC.some((path) => pathname === path || pathname.startsWith(`${path}/`))) return false;
  return PROTECTED.some((path) =>
    path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`),
  );
}

/**
 * The content security policy, with a nonce of its own, on every page.
 *
 * The nonce is made here because this is the one place that runs before every
 * page renders. It goes on the **request** as well as the response: Next reads
 * the policy off the incoming request while it renders, finds the nonce, and
 * stamps it on every script and style it writes itself. The root layout reads
 * `x-nonce` for the two it writes by hand. `src/lib/security/policy.ts` is the
 * policy, directive by directive.
 *
 * Every page here is already rendered per request — the layout reads the
 * locale cookie and resolves branding — so a nonce costs no static page
 * anything: there are none to lose.
 */
function withPolicy(request: NextRequest) {
  const nonce = createNonce();
  const policy = contentSecurityPolicy({
    nonce,
    development: process.env.NODE_ENV === "development",
    // What the browser loads pictures from. The server may call the backend at
    // an address of its own network, which means nothing to a browser.
    backendOrigin: originOf(process.env.API_PUBLIC_URL || process.env.API_BASE_URL),
    brandingOrigin: originOf(process.env.BRANDING_CONFIG_URL),
    config: securityConfig,
  });

  const forwarded = new Headers(request.headers);
  forwarded.set("x-nonce", nonce);
  forwarded.set("content-security-policy", policy);

  const secure = <T extends NextResponse>(response: T): T => {
    response.headers.set("Content-Security-Policy", policy);
    return response;
  };
  return {
    next: () => secure(NextResponse.next({ request: { headers: forwarded } })),
    redirect: (url: URL) => secure(NextResponse.redirect(url)),
  };
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const respond = withPolicy(request);

  // No backend, no sign-in, nothing to protect. The panel stays open so it can
  // be built and demoed, which is the state phase 3 shipped it in.
  if (!authenticationIsPossible()) return respond.next();

  const signedIn = Boolean(request.cookies.get(SESSION_COOKIE)?.value);

  /**
   * A prefetch is not a navigation, and must not say where the operator is going.
   *
   * Next prefetches the links on a page as soon as it renders. The sign-in
   * page links back to the dashboard, `/` is protected, and that prefetch
   * arrived here and **overwrote the return-to cookie with `/`** — before the
   * operator had finished typing their password. Anyone following a deep link
   * into the panel while signed out landed on the dashboard instead of where
   * they were going, every time.
   *
   * The signal is `Sec-Fetch-Dest`, not a framework header. The prefetch
   * reached this function as `mode: cors, dest: empty` with **no** `rsc` or
   * `next-router-prefetch` header and no `_rsc` parameter — both of which the
   * first two attempts at this check looked for, and neither of which was
   * there. A browser labels a real navigation `dest: document`, and that is
   * the thing being distinguished.
   *
   * Absent rather than wrong is treated as a navigation: a client that sends
   * no `Sec-Fetch-Dest` at all is old, not lying, and losing its return-to
   * would be a worse failure than the one being fixed.
   */
  const destination = request.headers.get("sec-fetch-dest");
  const isNavigation = destination === null || destination === "document";

  if (isProtected(pathname) && !signedIn) {
    const url = request.nextUrl.clone();
    url.pathname = "/signin";
    // Deliberately no `?next=` parameter. The intended destination goes in a
    // cookie instead: a redirect target in a query string is attacker-supplied
    // text that ends up in browser history and in referrer headers, and it is
    // the classic open-redirect shape. Here it never leaves our origin.
    url.search = "";

    const response = respond.redirect(url);
    // Still redirected — a prefetch of a protected route must not be served
    // its content either — but the destination is recorded only for a real
    // navigation.
    if (!isNavigation) return response;
    // Ten minutes: long enough to sign in, short enough to forget. The flags
    // are the session's own, so the name and its `Secure` cannot disagree.
    response.cookies.set(
      RETURN_TO_COOKIE,
      safeReturnPath(`${pathname}${search}`),
      sessionCookieOptions(600),
    );
    return response;
  }

  // Already signed in and looking at the sign-in page: send them in rather than
  // showing a form that would sign them in as the person they already are.
  if (signedIn && pathname === "/signin") {
    const url = request.nextUrl.clone();
    url.pathname = safeReturnPath(request.cookies.get(RETURN_TO_COOKIE)?.value);
    url.search = "";
    return respond.redirect(url);
  }

  return respond.next();
}

export const config = {
  // Everything except Next's own assets and the API routes, which authenticate
  // themselves — a route handler that redirected to a sign-in *page* would
  // answer a fetch with HTML.
  matcher: ["/((?!_next/static|_next/image|api/|favicon.ico|images/|fonts/|.*\\.svg$).*)"],
};
