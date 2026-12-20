import type { ErrorReporter } from "@/lib/errors/report";

/**
 * Where the panel's errors go. **The fork's edit surface for error reporting**
 *.
 *
 * Every error the panel can see arrives here once, as an `ErrorReport`: a
 * server render or route that threw, a route boundary, the global boundary, an
 * error outside React and a rejection nobody awaited. Each report says which
 * kind it is, and carries the path, the reference the operator was shown and
 * the build. `src/lib/errors/report.ts` builds it from an allowlist, so what
 * reaches this function has no cookie, no header, no form value and no query
 * string in it. A reporter should keep it that way: send what it is handed,
 * and add nothing it read from the page.
 *
 * **The base sends nothing anywhere.** It has no tracker to choose and no
 * address to send to, and a panel that quietly posted its errors to a service
 * nobody configured would be the defect. In development the report is printed,
 * so the seam can be seen working. A fork replaces the body of `report` and
 * nothing else; `docs/FORK.md` §6 has an example.
 *
 * This file is imported on the server (by `src/instrumentation.ts`, in both
 * the Node and the Edge runtimes) and in the browser. Whatever it imports has
 * to work in all three, or the reporter is split on `typeof window`.
 */
export const errorReporter: ErrorReporter = {
  report(report) {
    if (process.env.NODE_ENV === "development") {
      // eslint-disable-next-line no-console -- development only, and not `error`: the error itself has already been reported there once
      console.info("[error-report]", report);
    }
  },
};
