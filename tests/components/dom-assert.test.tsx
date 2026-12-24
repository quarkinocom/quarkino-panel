import assert from "node:assert/strict";
import { test } from "node:test";

import { render, screen } from "@testing-library/react";
import * as React from "react";

test("a comparison that finds an element fails with its markup, not React's tree", () => {
  render(<p role="note">Still here</p>);
  const found = screen.getByRole("note");
  assert.equal(found, found);
  assert.throws(
    () => assert.equal(screen.queryByRole("note"), null),
    (error: assert.AssertionError) => {
      assert.match(error.message, /Still here/);
      assert.equal(typeof error.actual, "string");
      return error.message.length < 2000;
    },
  );
  assert.throws(() => assert.deepEqual([1], [2]), { code: "ERR_ASSERTION" });
});
