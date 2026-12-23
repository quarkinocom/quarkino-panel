import test from "node:test";
import assert from "node:assert/strict";

import { readableDescription } from "@/screens/notifications/notifications";

test("a description written for developers is said as plain words", () => {
  assert.equal(
    readableDescription("(#805) Sent when `account_security` was written to the account."),
    "Sent when account_security was written to the account.",
  );
  assert.equal(readableDescription("Paid (#12, #14)."), "Paid.");
});

test("a description that is only a reference says nothing", () => {
  assert.equal(readableDescription("(#805)"), undefined);
  assert.equal(readableDescription(null), undefined);
  assert.equal(readableDescription(""), undefined);
});

test("an ordinary description is kept as it came", () => {
  assert.equal(readableDescription("From the order to the door."), "From the order to the door.");
});
