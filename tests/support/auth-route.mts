/**
 * One call to the sign-in route, in a process that may load it.
 *
 * `auth-handlers.ts` is `server-only`, which throws on import unless the
 * `react-server` condition is set — and the test runner does not set it, for
 * good reason: every other test here would then resolve React's server build.
 * So a test that needs the route itself spawns this under the condition, with
 * the fixture backend configured in its environment, and reads one line of
 * JSON back. The same shape `tests/gates/scanners.test.ts` uses for a script.
 *
 *   node --conditions=react-server --import tsx tests/support/auth-route.mts \
 *     <action> <json body | -> <cookie header | ->
 */
import { NextRequest } from "next/server";

import { handleAuthAction } from "../../src/lib/api/session/auth-handlers.ts";

const [action = "login", body = "-", cookie = "-"] = process.argv.slice(2);

const headers = new Headers({ "content-type": "application/json" });
if (cookie !== "-") headers.set("cookie", cookie);

const response = await handleAuthAction(
  new NextRequest(`http://localhost/api/auth/${action}`, {
    method: "POST",
    headers,
    body: body === "-" ? undefined : body,
  }),
  action,
);

process.stdout.write(
  JSON.stringify({
    status: response.status,
    body: await response.json(),
    setCookie: response.headers.getSetCookie(),
  }),
);
