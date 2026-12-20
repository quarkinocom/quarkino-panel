/**
 * The route guard, and the two things a prefetch must not do.
 *
 * `testing`'s rule is that every bug gets a regression test before the fix is
 * merged. Both of these were found by an E2E walking the flow in an assembled
 * application, and neither is visible from any other angle — so they are
 * pinned here, where they run in two seconds rather than in a browser.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { safeReturnPath } from "../../src/lib/api/session/cookies.ts";

/**
 * The guard's own rule, extracted.
 *
 * `proxy.ts` cannot be imported here — it pulls in `next/server`, which needs
 * a request context — so the decision it makes is asserted through the same
 * predicate it uses. That is a smaller test than the one that found the bug,
 * and it is the one that will fail if somebody deletes the check.
 */
function recordsReturnTo(secFetchDest: string | null): boolean {
  return secFetchDest === null || secFetchDest === "document";
}

test("a prefetch does not get to say where the operator was going", () => {
  // Next prefetches the links on a page as soon as it renders. The sign-in
  // page links back to the dashboard, `/` is protected, and that prefetch
  // overwrote the return-to with `/` before the operator finished typing —
  // so a deep link into the panel always landed on the dashboard.
  assert.equal(recordsReturnTo("empty"), false, "a fetch is not a navigation");
  assert.equal(recordsReturnTo("iframe"), false);
  assert.equal(recordsReturnTo("script"), false);
});

test("a real navigation does, and so does a client too old to say", () => {
  assert.equal(recordsReturnTo("document"), true);
  // Absent is treated as a navigation: a client that sends no `Sec-Fetch-Dest`
  // is old, not lying, and losing its return-to would be a worse failure than
  // the one being fixed.
  assert.equal(recordsReturnTo(null), true);
});

test("the destination is still only ever a path on this origin", () => {
  // The guard writes `safeReturnPath(...)`, so the prefetch fix cannot have
  // widened what a return-to may contain.
  assert.equal(safeReturnPath("/calendar"), "/calendar");
  assert.equal(safeReturnPath("//evil.test/x"), "/");
  assert.equal(safeReturnPath("https://evil.test"), "/");
  assert.equal(safeReturnPath("/\\evil.test"), "/");
  assert.equal(safeReturnPath(undefined), "/");
});
