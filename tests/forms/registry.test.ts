/**
 * The registry, and the promise it makes to a fork.
 *
 * `schema-forms`: adding a field type is adding a registry entry, never
 * editing the renderer. That is only true if a type the base has never heard
 * of behaves exactly like one it ships — same validation, same emptiness, same
 * recursion. These tests register types the base does not have, which is the
 * same act the earlier AC 7 asks a fork to perform.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  clearFieldRegistry,
  emptyValueFor,
  getField,
  isFieldEmpty,
  registerField,
  registeredFieldTypes,
} from "../../src/lib/forms/registry.ts";
import type { FieldMetadata } from "../../src/lib/forms/types.ts";

/** A control is a component; nothing here renders, so a stand-in suffices. */
const control = (() => null) as never;

const field = (over: Partial<FieldMetadata> = {}): FieldMetadata => ({
  key: "k",
  type: "TEXT",
  label: "L",
  required: false,
  ...over,
});

test("a type a fork invents is registered and found like any other", () => {
  clearFieldRegistry();
  registerField("COLOUR_PICKER", { control, empty: () => "#000000" });
  assert.ok(getField("COLOUR_PICKER"));
  assert.deepEqual(registeredFieldTypes(), ["COLOUR_PICKER"]);
  assert.equal(emptyValueFor(field({ type: "COLOUR_PICKER" })), "#000000");
});

test("registering the same type twice is refused unless it is meant", () => {
  clearFieldRegistry();
  registerField("TEXT", { control });
  // Two entries for one type means import order decides which control renders,
  // which looks like the control changing at random.
  assert.throws(() => registerField("TEXT", { control }), /already registered/);
  registerField("TEXT", { control, empty: () => "replaced" }, { replace: true });
  assert.equal(emptyValueFor(field()), "replaced");
});

test("an unregistered type has no value invented for it", () => {
  clearFieldRegistry();
  // Not `""`. A type nothing knows about has no business being given a string,
  // and a form that seeds one has silently changed the record.
  assert.equal(emptyValueFor(field({ type: "NOPE" })), undefined);
});

test("emptiness is per type, because the default is wrong for three of them", () => {
  clearFieldRegistry();
  registerField("BOOLEAN", { control, isEmpty: (value) => value === undefined });
  registerField("NUMBER", { control, isEmpty: (value) => value === undefined || value === null });
  registerField("TEXT", { control });

  // `false` is a real answer, and `0` is a real answer. A single `!value`
  // check reports both as missing and blocks a valid form.
  assert.equal(isFieldEmpty(field({ type: "BOOLEAN" }), false), false);
  assert.equal(isFieldEmpty(field({ type: "NUMBER" }), 0), false);
  assert.equal(isFieldEmpty(field({ type: "BOOLEAN" }), undefined), true);

  // The default covers the ordinary cases, whitespace included.
  assert.equal(isFieldEmpty(field(), "   "), true);
  assert.equal(isFieldEmpty(field(), "a"), false);
  assert.equal(isFieldEmpty(field(), []), true);
});
