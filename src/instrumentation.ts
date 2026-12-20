import type { Instrumentation } from "next";

import { errorReporter } from "@/config/error-reporting";
import { buildReport, deliver, digestOf, newReference } from "@/lib/errors/report";

/**
 * Every error the server catches: a render, a route handler, a server action,
 * the proxy.
 *
 * `request.headers` is deliberately never read. The cookie and the
 * authorization header are in it, and a reporter handed the request would be
 * one line away from sending both. `request.path` includes the query string,
 * which `buildReport` cuts. The digest is what the operator's screen shows and
 * what Next prints beside the error in its own log, so the three can be joined.
 *
 * Awaited, as Next's documentation asks of anything asynchronous in here, and
 * `deliver` makes sure a reporter that throws cannot turn one error into two.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const digest = digestOf(error);
  await deliver(
    errorReporter,
    buildReport(error, {
      kind: "server",
      id: digest ?? newReference(),
      digest,
      path: request.path,
      method: request.method,
      route: context.routePath,
      routeType: context.routeType,
    }),
  );
};
