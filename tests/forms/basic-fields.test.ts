/**
 * The twelve types, at the boundary where they meet a server.
 *
 * `parse` and `serialise` are not decoration. A server that stores `"7"` for a
 * NUMBER and a form that holds `7` disagree about whether the field changed; a
 * form that submits `""` for an untouched optional DATE has written an empty
 * string into a date column. And the validators are the only place the base
 * makes a security claim about a value it will later render.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  validateEmail,
  validatePhone,
  validateUrl,
} from "../../src/components/fields/validators.ts";

test("a URL is checked against an allowlist of schemes, not a blocklist", () => {
  assert.equal(validateUrl("https://example.test/a"), null);
  assert.equal(validateUrl("http://example.test"), null);
  assert.equal(validateUrl("mailto:a@example.test"), null);
  // Everything not on the list, whether or not anyone thought of it.
  assert.deepEqual(validateUrl("ftp://example.test"), { key: "unsafe-url" });
  assert.deepEqual(validateUrl("file:///etc/passwd"), { key: "unsafe-url" });
});

test("the hostile URLs a blocklist lets through", () => {
  // Each of these is a real stored-XSS vector, and each defeats a naive
  // startsWith("javascript:") check.
  const hostile = [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "  javascript:alert(1)",
    "java\tscript:alert(1)",
    "java\nscript:alert(1)",
    "jav ascript:alert(1)",
    // A zero-width space, which is invisible in a diff and in a review.
    "java\u200bscript:alert(1)",
    "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
    "vbscript:msgbox(1)",
  ];
  for (const value of hostile) {
    const issue = validateUrl(value);
    assert.notEqual(issue, null, `${JSON.stringify(value)} was accepted`);
    assert.equal(
      issue?.key,
      "unsafe-url",
      `${JSON.stringify(value)} was rejected for the wrong reason`,
    );
  }
});

test("a value that is not a URL at all is reported as that, not as unsafe", () => {
  // The distinction matters to the operator: one is a typo and the other is a
  // refusal, and they need different words.
  assert.deepEqual(validateUrl("not a url"), { key: "invalid-url" });
  assert.deepEqual(validateUrl("/relative/path"), { key: "invalid-url" });
  // An empty optional field is neither.
  assert.equal(validateUrl(""), null);
});

test("a phone number is digits and a country code, and a code alone is not one", () => {
  assert.equal(validatePhone("+989123456789"), null);
  assert.equal(validatePhone("+441234567"), null);
  // What an emptied national part leaves behind.
  assert.deepEqual(validatePhone("+98"), { key: "invalid-phone" });
  assert.deepEqual(validatePhone(""), { key: "invalid-phone" });
  assert.deepEqual(validatePhone("+98 912 345"), { key: "invalid-phone" });
});

test("a code the field's options give a pattern is held to it", () => {
  const field = {
    key: "mobile",
    type: "PHONE",
    label: "Mobile",
    required: false,
    config: { options: [{ value: "+98", label: "+98", pattern: "^9\\d{9}$" }, "+44"] },
  } as const;
  assert.equal(validatePhone("+989123456789", field), null);
  assert.deepEqual(validatePhone("+982123456789", field), { key: "invalid-phone" });
  assert.equal(validatePhone("+441234567", field), null);
});

test("email is permissive on purpose", () => {
  assert.equal(validateEmail("a@b.co"), null);
  assert.equal(validateEmail("first.last+tag@sub.example.test"), null);
  // Only the shapes that obviously are not addresses. The strict regexes in
  // circulation reject addresses that work, and the server can actually
  // deliver mail.
  assert.deepEqual(validateEmail("nope"), { key: "invalid-email" });
  assert.deepEqual(validateEmail("a@b"), { key: "invalid-email" });
  assert.deepEqual(validateEmail("a b@c.co"), { key: "invalid-email" });
});
