import assert from "node:assert/strict";
import test from "node:test";

import { isSlug, slugify } from "../../src/components/ui/slug-input-value.ts";

test("typing is made into the nearest slug", () => {
  assert.equal(slugify("Spring Sale"), "spring-sale");
  assert.equal(slugify("a_b  c"), "a-b-c");
  assert.equal(slugify("Café 24"), "caf-24");
  assert.equal(slugify("--a---b"), "a-b");
  assert.equal(slugify("حراج"), "");
});

test("Persian digits become Latin ones", () => {
  assert.equal(slugify("sale ۱۴۰۵"), "sale-1405");
});

test("a trailing hyphen survives typing and goes when the slug is final", () => {
  assert.equal(slugify("my-"), "my-");
  assert.equal(slugify("my-", { final: true }), "my");
  assert.equal(slugify("my post ", { final: true }), "my-post");
});

test("only a finished slug is one", () => {
  assert.equal(isSlug("spring-sale-2026"), true);
  for (const bad of ["", "-a", "a-", "a--b", "A", "a/b", "a b"])
    assert.equal(isSlug(bad), false, bad);
});
