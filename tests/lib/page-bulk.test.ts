import assert from "node:assert/strict";
import test from "node:test";

import { batches } from "../../src/lib/pages/bulk.tsx";

test("no request names more rows than the server takes", () => {
  assert.deepEqual(batches([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(batches([], 2), []);
});
