/**
 * The field box, and the gate that stops it being written a sixth time.
 *
 * Five components — `Input`, `Textarea`, `NativeSelect`, `Select`'s
 * trigger and `DatePicker`'s trigger — each had the same 17 tokens written out
 * by hand, including the whole disabled and focus story. `FIELD_BOX` and the
 * three `FIELD_EDGE_*` constants in `form-field.tsx` are the one declaration.
 *
 * A test rather than a scanner, on `state-union-parity`'s terms: this reads two
 * files against each other and there is nothing to run. The sources are read as
 * **text**, because what is being asserted is the source.
 *
 * The extractor **throws** rather than returning nothing. A copy check that
 * finds no files and reports success is the same failure wearing a hat.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { readdirSync, readFileSync } from "node:fs";

import { readSourceFiles, repoRoot } from "../support/files.ts";

const UI = `${repoRoot}/src/components/ui`;

const sources = new Map<string, string>();
for (const file of readdirSync(UI)) {
  if (file.endsWith(".tsx")) sources.set(file, readFileSync(`${UI}/${file}`, "utf8"));
}
if (sources.size === 0) {
  throw new Error(`No components found in ${UI}. This check is reading nothing.`);
}

/**
 * The five that draw a field box, named rather than inferred.
 *
 * Either spelling of the box counts. `FIELD_GROUP` is `FIELD_BOX` drawn around
 * a control and its siblings, and `DatePicker` moved to it when its
 * clear button had to sit beside the trigger rather than inside it.
 */
const FIELD_BOXES = [
  "input.tsx",
  "textarea.tsx",
  "native-select.tsx",
  "select.tsx",
  "date-picker.tsx",
];

test("every component that draws a field box reads the one declaration", () => {
  for (const file of FIELD_BOXES) {
    const source = sources.get(file);
    assert.ok(source, `${file} is gone — this list is stale, not passing`);
    assert.match(
      source,
      /\bFIELD_(BOX|GROUP)\b/,
      `${file} draws a field box without FIELD_BOX or FIELD_GROUP`,
    );
  }
});

/**
 * The focus ring, which is the token most likely to be re-typed: it is four
 * classes that look like boilerplate and are in fact the panel's whole focus
 * language.
 *
 * `form-field.tsx` is excluded because it is the declaration. The
 * `focus-within:` spelling, for a box whose focus lands on a child, is held by
 * the test after this one.
 */
test("nothing writes the field focus ring inline any more", () => {
  const offenders = [...sources]
    .filter(([file]) => file !== "form-field.tsx")
    .filter(([, source]) => source.includes("focus:ring-primary/10"))
    .map(([file]) => file);

  assert.deepEqual(
    offenders,
    [],
    `${offenders.join(", ")} writes the field focus ring by hand.\n\n` +
      `It belongs to FIELD_BOX in form-field.tsx. Five components had their own\n` +
      `copy before, and a fork re-branding the ring had to find all five.`,
  );
});

/**
 * The `focus-within:` twin, and the copies it replaced.
 *
 * An earlier issue wrote the child-focus ring out in `Combobox` rather than declare a
 * second constant. By an earlier issue it had been written four times: `Combobox`,
 * `EditorSurface`, and two wrappers in the demo that put a glyph beside an
 * `Input`. `FIELD_GROUP_FOCUS` is the one spelling now, and `Input`'s `start`
 * and `end` are what a wrapper by hand becomes. This reads the whole of `src/`,
 * the demo included, because a demo is what a fork copies first.
 */
test("nothing writes the child-focus ring inline either", () => {
  const offenders = readSourceFiles(["src"], [".ts", ".tsx"])
    .filter(({ path }) => !path.endsWith("src/components/ui/form-field.tsx"))
    .filter(({ source }) => source.includes("focus-within:ring-primary/10"))
    .map(({ path }) => path);

  assert.deepEqual(
    offenders,
    [],
    `${offenders.join(", ")} writes the child-focus ring by hand.\n\n` +
      `A box around an input and its adornments is Input's start/end. Any other box\n` +
      `whose focus lands on a child reads FIELD_GROUP_FOCUS from form-field.tsx.`,
  );
});

/**
 * Scoped to the five, deliberately.
 *
 * The obvious rule — *no component may name `border-danger` itself* — reports
 * twelve that are working: `Alert`, `StatusChip`, `Toast`, `Badge`, `Card`,
 * `ErrorState` and the rest paint a danger **tone**, which is a different claim
 * from a field's invalid edge and has nothing to do with this constant. A gate
 * that cries wolf gets switched off.
 */
/**
 * The affirmative twin that is not there, locked.
 *
 * `Input` carried a `success` prop with zero call sites, nothing in `FormField`
 * announcing it, and no `CatalogState` to demonstrate it under. An earlier issue asked for
 * the mirror on `Textarea`; the answer was to remove the original instead, and
 * this test is so that "Textarea is missing success" cannot be re-filed and
 * quietly fixed the other way.
 */
test("no field control paints an affirmative edge nothing announces", () => {
  for (const file of FIELD_BOXES) {
    const source = sources.get(file)!;
    assert.doesNotMatch(
      source,
      /\bsuccess\??:\s*boolean|border-success/,
      `${file} offers an affirmative visual state. FormField announces nothing for\n` +
        `it and the catalogue has no state to demonstrate it under, so it is paint\n` +
        `only a sighted reader gets. If a fork needs it, it belongs on FormField.`,
    );
  }
});

test("the five name the invalid edge once, through the constant", () => {
  for (const file of FIELD_BOXES) {
    const source = sources.get(file)!;
    assert.match(
      source,
      /\bFIELD_(GROUP_)?EDGE_INVALID\b/,
      `${file} does not use FIELD_EDGE_INVALID or FIELD_GROUP_EDGE_INVALID`,
    );
    assert.doesNotMatch(
      source,
      /"border-danger/,
      `${file} names the invalid edge itself. Before, three of the five had\n` +
        `\`border-danger\` alone and two had the focus half as well, so focusing an\n` +
        `invalid field in those three cleared the very signal it was showing.`,
    );
  }
});
