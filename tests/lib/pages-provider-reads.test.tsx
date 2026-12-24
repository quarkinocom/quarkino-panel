import assert from "node:assert/strict";
import test from "node:test";

import { reads } from "../../src/lib/pages/PageProvider.tsx";

test("a deleted record's own reads are known by their path, and nobody else's are", () => {
  const gone = "/admin/collections/col_1";
  assert.ok(reads(gone, gone));
  assert.ok(reads(`${gone}?locale=fa`, gone));
  assert.ok(reads(`collections/listCollectionItems#${gone}/items`, gone));
  assert.ok(reads(`collections/listCollectionItems#${gone}/items#choices`, gone));
  assert.ok(!reads("collections/listCollections#/admin/collections", gone));
  assert.ok(!reads("/admin/collections/col_10", gone));
  assert.ok(!reads("collections/getCollection", gone));
});
