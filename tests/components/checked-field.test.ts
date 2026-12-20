/**
 * `checkedFieldProps`: the verdict every checked field shares.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { checkedFieldProps, digitsFromPaste } from "../../src/components/ui/checked-field.ts";

const base = { failure: "wrong", found: "Bank", statusId: "s" };

test("nothing is said, and nothing is invalid, until the value is complete", () => {
  const { input, status } = checkedFieldProps({ ...base, complete: false, valid: false });
  assert.equal(input.invalid, false);
  assert.equal("aria-invalid" in input, false);
  assert.equal(status.children, "");
});

test("a complete value that fails is painted, announced and explained", () => {
  const { input, status } = checkedFieldProps({ ...base, complete: true, valid: false });
  assert.equal(input.invalid, true);
  assert.equal(input["aria-invalid"], true);
  assert.equal(status.children, "wrong");
  assert.match(status.className, /text-danger-strong/);
});

test("a complete value that passes says what was found, and never sets aria-invalid", () => {
  const { input, status } = checkedFieldProps({ ...base, complete: true, valid: true });
  assert.equal("aria-invalid" in input, false);
  assert.equal(status.children, "Bank");
  const quiet = checkedFieldProps({ ...base, found: undefined, complete: true, valid: true });
  assert.equal(quiet.status.children, "");
});

test("the status line is joined to what the caller had already described", () => {
  const { input, status } = checkedFieldProps({
    ...base,
    complete: false,
    valid: false,
    describedBy: "hint",
  });
  assert.equal(input["aria-describedby"], "s hint");
  assert.equal(status.id, "s");
  assert.equal(status.role, "status");
});

test("pasted digits are Latin, separated from everything else, and capped", () => {
  assert.equal(digitsFromPaste("۰۰۱-۲۳۴ 567", 10), "001234567");
  assert.equal(digitsFromPaste("12345678901234", 10), "1234567890");
  assert.equal(digitsFromPaste("no digits", 10), "");
});
