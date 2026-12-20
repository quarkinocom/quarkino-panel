/**
 * The refusal comes first and each allowance after it, because in
 * `next.config.ts` the later of two entries setting one header wins.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { indexableRoutes } from "../../src/config/indexing.ts";
import { ALLOW_INDEXING, REFUSE_INDEXING, robotsHeaders } from "../../src/lib/security/robots.ts";

test("the base indexes nothing", () => {
  assert.deepEqual(indexableRoutes, []);
  assert.deepEqual(robotsHeaders(indexableRoutes), [
    { source: "/:path*", headers: [{ key: "X-Robots-Tag", value: REFUSE_INDEXING }] },
  ]);
});

test("a route a fork names is allowed after the refusal, so it wins", () => {
  const entries = robotsHeaders(["/status", "/docs/:path*"]);
  assert.equal(entries[0]!.source, "/:path*");
  assert.equal(entries[0]!.headers[0]!.value, REFUSE_INDEXING);
  assert.deepEqual(
    entries.slice(1).map((entry) => [entry.source, entry.headers[0]!.value]),
    [
      ["/status", ALLOW_INDEXING],
      ["/docs/:path*", ALLOW_INDEXING],
    ],
  );
});
