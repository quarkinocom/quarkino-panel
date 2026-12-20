/**
 * The form-control rule, proved in both directions.
 *
 * The rule this replaces was "an entry declares *some* states", which an entry
 * omitting `invalid` passed — and twelve did. The number was then measured
 * three times and came back three different ways (12 controls, 27, 19),
 * because each pass guessed differently at which entries were form controls
 * and one of them decided `Button` was missing `required`. That is why the
 * fact is declared in `src/catalog/meta.ts` and the rule is a function over
 * entries rather than a heuristic over names or skills.
 *
 * The second half of this file is the half that matters. An escape hatch is
 * only worth having if it cannot quietly become the way every entry opts out,
 * so an exemption without a real sentence, and an exemption for a state the
 * entry actually declares, both have to fail.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { FORM_CONTROL_STATES, checkFormControl } from "../../scripts/catalog-rules.mjs";
import { catalogMeta } from "../../src/catalog/meta.ts";

interface Entry {
  name: string;
  states: string[];
  formControl?: { notApplicable?: Record<string, unknown> };
}

const entry = (over: Partial<Entry> = {}): Entry => ({
  name: "Probe",
  states: ["default", "filled", "invalid", "required", "overflow"],
  formControl: {},
  ...over,
});

const REASON = "Nothing here has a length that grows with what a person typed.";

/* ---- What it must accept ---------------------------------------------- */

test("a control declaring all four passes", () => {
  assert.deepEqual(checkFormControl(entry()), []);
});

test("an entry that is not a form control is not held to the four", () => {
  // Button was the worked example of getting this wrong: it has none of these
  // states and must not be asked for them.
  assert.deepEqual(
    checkFormControl({ name: "Button", states: ["default", "disabled", "loading"] }),
    [],
  );
});

test("a state excused with a real reason passes", () => {
  const excused = entry({
    states: ["default", "filled", "invalid", "required"],
    formControl: { notApplicable: { overflow: REASON } },
  });
  assert.deepEqual(checkFormControl(excused), []);
});

/* ---- What it must catch ----------------------------------------------- */

for (const state of FORM_CONTROL_STATES) {
  test(`catches a control that silently omits ${state}`, () => {
    const missing = entry({ states: entry().states.filter((each) => each !== state) });
    const problems = checkFormControl(missing);
    assert.equal(problems.length, 1, `expected one problem, got ${JSON.stringify(problems)}`);
    assert.match(problems[0], new RegExp(`neither declares "${state}"`));
  });
}

test("catches an exemption with no reason behind it", () => {
  // "n/a" passes a non-empty check and tells the next reader nothing, which is
  // exactly how an exemption list rots into a list of opt-outs.
  for (const reason of ["", "   ", "n/a", "not applicable"]) {
    const lazy = entry({
      states: ["default", "filled", "invalid", "required"],
      formControl: { notApplicable: { overflow: reason } },
    });
    assert.match(
      checkFormControl(lazy).join("\n"),
      /excuses "overflow" without saying why/,
      `"${reason}" was accepted as a reason`,
    );
  }
});

test("catches an entry that both declares a state and excuses it", () => {
  const contradiction = entry({ formControl: { notApplicable: { overflow: REASON } } });
  assert.match(
    checkFormControl(contradiction).join("\n"),
    /both declares "overflow" and says it does not apply/,
  );
});

test("catches an exemption for a state that is not one of the four", () => {
  const wrong = entry({ formControl: { notApplicable: { loading: REASON } } });
  assert.match(checkFormControl(wrong).join("\n"), /not one of the form-control states/);
});

/* ---- Against the real catalogue --------------------------------------- */

test("every entry in the catalogue satisfies the rule", () => {
  const problems = catalogMeta.flatMap((each) => checkFormControl(each));
  assert.deepEqual(problems, [], problems.join("\n"));
});

test("the controls a form is built from are all declared as form controls", () => {
  // A spot check with teeth: these are the entries `schema-forms`' registry
  // renders through, and one of them losing its declaration would take the
  // whole rule with it silently.
  const declared = new Set(catalogMeta.filter((each) => each.formControl).map((each) => each.name));
  for (const name of [
    "Input",
    "Textarea",
    "Checkbox",
    "RadioGroup",
    "Switch",
    "Slider",
    "NativeSelect",
    "Select",
    "Combobox",
    "DatePicker",
    "FormField",
    "TextField",
    "SelectField",
    "MediaField",
  ]) {
    assert.ok(declared.has(name), `${name} is no longer declared as a form control`);
  }
  // And the boundary the definition draws, asserted rather than assumed:
  // Toggle's own whenNotToUse says a Switch is the thing that gets saved.
  assert.ok(!declared.has("Toggle"), "Toggle is not a form control");
  assert.ok(!declared.has("Button"), "Button is not a form control");
});
