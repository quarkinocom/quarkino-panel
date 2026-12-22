/**
 * Validation derived from metadata, and the paths it reports on.
 *
 * The two things worth testing are the two that are easy to get subtly wrong:
 * a rule that fires on a field the operator never touched, and a path that
 * does not match the one `AppError.fields` uses — because the second means a
 * server rejection lands nowhere and the operator sees a form that refuses to
 * save with no message on it.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { clearFieldRegistry, registerField } from "../../src/lib/forms/registry.ts";
import { joinPath, setAtPath, valueAtPath } from "../../src/lib/forms/paths.ts";
import { constraintsOf, validateField, validateForm } from "../../src/lib/forms/validate.ts";
import type { FieldMetadata } from "../../src/lib/forms/types.ts";

const control = (() => null) as never;

const field = (over: Partial<FieldMetadata> = {}): FieldMetadata => ({
  key: "name",
  type: "TEXT",
  label: "Name",
  required: false,
  ...over,
});

function withBaseTypes() {
  clearFieldRegistry();
  registerField("TEXT", { control });
  registerField("NUMBER", { control, isEmpty: (v) => v === undefined || v === null });
  registerField("GROUP", { control, container: true, isEmpty: (v) => v === undefined });
}

test("required fires on absence, and nothing else does", () => {
  withBaseTypes();
  assert.deepEqual(validateField(field({ required: true }), ""), { key: "required" });
  assert.equal(validateField(field(), ""), null);
  // The one that is easy to get wrong: a length rule over an untouched
  // optional field reports "too short" on a field nobody filled in.
  assert.equal(validateField(field({ config: { minLength: 3 } }), ""), null);
  assert.deepEqual(validateField(field({ required: true, config: { minLength: 3 } }), ""), {
    key: "required",
  });
});

test("bounds and pattern come out of config, and carry their number", () => {
  withBaseTypes();
  assert.deepEqual(validateField(field({ config: { minLength: 3 } }), "ab"), {
    key: "too-short",
    values: { min: 3 },
  });
  assert.deepEqual(validateField(field({ config: { maxLength: 2 } }), "abc"), {
    key: "too-long",
    values: { max: 2 },
  });
  assert.deepEqual(validateField(field({ type: "NUMBER", config: { min: 5 } }), 4), {
    key: "too-small",
    values: { min: 5 },
  });
  assert.deepEqual(validateField(field({ type: "NUMBER", config: { max: 5 } }), 6), {
    key: "too-large",
    values: { max: 5 },
  });
  assert.deepEqual(validateField(field({ config: { pattern: "^[a-z]+$" } }), "AB"), {
    key: "pattern",
  });
  assert.equal(validateField(field({ config: { pattern: "^[a-z]+$" } }), "ab"), null);
});

test("an issue is a key and its values, never a sentence", () => {
  withBaseTypes();
  const issue = validateField(field({ config: { maxLength: 2 } }), "abc");
  // The whole reason this shape exists: a rule that returned text could not be
  // translated, and would have shipped English into the Persian panel.
  assert.equal(typeof issue?.key, "string");
  assert.equal("message" in (issue ?? {}), false);
});

test("a config the server sent wrong does not take the form down", () => {
  withBaseTypes();
  // `additionalProperties: true` means anything can be in here.
  assert.deepEqual(constraintsOf(field({ config: { minLength: "three", max: null } })), {
    minLength: undefined,
    maxLength: undefined,
    min: undefined,
    max: undefined,
    pattern: undefined,
    patternMessage: undefined,
    equals: undefined,
  });
  // A pattern that will not compile is a server bug. Failing every value
  // against it would block an operator from a form they cannot fix.
  assert.equal(validateField(field({ config: { pattern: "([" } }), "anything"), null);
});

test("nested issues use the dotted paths AppError.fields already uses", () => {
  withBaseTypes();
  const fields: FieldMetadata[] = [
    {
      key: "address",
      type: "GROUP",
      label: "Address",
      required: false,
      fields: [field({ key: "city", required: true })],
    },
  ];
  // `address.city`, exactly as the adapter flattens a server error — which is
  // what lets one renderer put both under the same input.
  assert.deepEqual(validateForm(fields, { address: {} }), {
    "address.city": { key: "required" },
  });
});

test("a repeatable group indexes its rows", () => {
  withBaseTypes();
  const fields: FieldMetadata[] = [
    {
      key: "items",
      type: "GROUP",
      label: "Items",
      required: false,
      repeatable: true,
      fields: [field({ key: "sku", required: true })],
    },
  ];
  assert.deepEqual(validateForm(fields, { items: [{ sku: "a" }, {}] }), {
    "items.1.sku": { key: "required" },
  });
});

test("a missing required group reports once, not once per child", () => {
  withBaseTypes();
  const fields: FieldMetadata[] = [
    {
      key: "address",
      type: "GROUP",
      label: "Address",
      required: true,
      fields: [field({ key: "city", required: true }), field({ key: "street", required: true })],
    },
  ];
  // Two messages for one omission reads as two problems.
  assert.deepEqual(validateForm(fields, {}), { address: { key: "required" } });
});

test("paths read and write without mutating what React has already rendered", () => {
  const values = { address: { city: "Tehran" }, items: [{ sku: "a" }] };
  assert.equal(valueAtPath(values, "address.city"), "Tehran");
  assert.equal(valueAtPath(values, "items.0.sku"), "a");
  assert.equal(valueAtPath(values, "items.9.sku"), undefined);
  assert.equal(valueAtPath(values, "nope.deeper"), undefined);

  const next = setAtPath(values, "items.1.sku", "b");
  assert.deepEqual(next.items, [{ sku: "a" }, { sku: "b" }]);
  // The original is untouched: writing into it would leave the form holding a
  // value React has already rendered, and the screen would stop following.
  assert.deepEqual(values.items, [{ sku: "a" }]);
  assert.notEqual(next.items, values.items);

  // A numeric segment builds an array, not an object with a "0" key.
  const built = setAtPath({} as { items?: unknown[] }, "items.0.sku", "x");
  assert.ok(Array.isArray(built.items));
  assert.equal(joinPath(["items", 0], "sku"), "items.0.sku");
});

test("equals reads a sibling, and names it by its label", () => {
  withBaseTypes();
  const fields = [
    field({ key: "password", label: "Password" }),
    field({ key: "confirm", label: "Confirm password", config: { equals: "password" } }),
  ];
  assert.deepEqual(validateForm(fields, { password: "s3cret", confirm: "s3cret" }), {});
  assert.deepEqual(validateForm(fields, { password: "s3cret", confirm: "secret" }), {
    confirm: { key: "must-match", values: { other: "Password" } },
  });
  // A key, never a sentence: the words are the catalogue's.
  assert.equal(constraintsOf(fields[1]!).equals, "password");
});

test("equals is scoped to the group the field sits in", () => {
  withBaseTypes();
  const fields = [
    field({ key: "password", label: "Outer" }),
    field({
      key: "account",
      type: "GROUP",
      label: "Account",
      fields: [
        field({ key: "password", label: "Password" }),
        field({ key: "confirm", label: "Confirm", config: { equals: "password" } }),
      ],
    }),
  ];
  const issues = validateForm(fields, {
    password: "outer",
    account: { password: "inner", confirm: "inner" },
  });
  assert.deepEqual(issues, {});
});

test("an empty optional confirmation is not a mismatch, and a required one is required", () => {
  withBaseTypes();
  const confirm = field({ key: "confirm", config: { equals: "password" } });
  const context = { siblings: { password: "x" }, fields: [confirm] };
  assert.equal(validateField(confirm, "", context), null);
  assert.deepEqual(validateField({ ...confirm, required: true }, "", context), {
    key: "required",
  });
});
