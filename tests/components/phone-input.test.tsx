/**
 * The wiring `phone-input-value.test.ts` cannot reach: which control each half
 * renders as, what leaves the component, and the one rule an earlier issue wrote down —
 * **nothing direction-sensitive on the `tel` input.**
 *
 * Chromium gives `input[type="tel"]` its own `direction: ltr`, so a logical
 * property written on that element is logical in a direction the rest of the
 * panel is not. That defect is invisible to every gate this repo has —
 * `check-logical-properties.mjs` looks for physical utilities and there are
 * none, and jsdom lays nothing out, so no test can be asked where the text
 * ended up. What is checkable without layout is the rule itself: which classes
 * are on which element. Same shape as `demo-phone-input.test.tsx`, which holds
 * it for the showcase's input group; this file holds it for the base's control.
 */
import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { PhoneInput } from "../../src/components/ui/phone-input.tsx";
import {
  FALLBACK_DIALLING_CODES,
  type DiallingCodeEntry,
} from "../../src/components/ui/phone-input-value.ts";

/**
 * Every utility whose meaning depends on the direction of the element carrying
 * it — insets, margins, padding, radius, borders and alignment. A `tel` input
 * resolves all of them against its own `ltr`, so it may carry none of them.
 */
const DIRECTIONAL =
  /(^|:)-?(?:m[se]|p[se]|start|end|inset-inline-start|inset-inline-end|rounded-[se]|rounded-[se][se]|border-[se]|text-(?:start|end)|float-(?:start|end))(-|$)/;

const classesOf = (element: Element): string[] => element.className.split(/\s+/).filter(Boolean);

function Harness({
  initial = "",
  codes,
  readOnly,
}: {
  initial?: string;
  codes?: readonly DiallingCodeEntry[];
  readOnly?: boolean;
}) {
  const [value, setValue] = React.useState(initial);
  return (
    <>
      <PhoneInput
        value={value}
        onChange={setValue}
        codes={codes}
        readOnly={readOnly}
        label="Dialling code"
      />
      <output>{value}</output>
    </>
  );
}

const telOf = (container: HTMLElement) =>
  container.querySelector('input[type="tel"]') as HTMLInputElement;
const storedOf = (container: HTMLElement) =>
  (container.querySelector("output") as HTMLOutputElement).textContent;

for (const readOnly of [false, true]) {
  test(`the tel input carries no class resolved in its own direction (readOnly: ${readOnly})`, () => {
    const { container } = renderPanel(<Harness initial="+989123456789" readOnly={readOnly} />, {
      locale: "fa",
    });

    const input = telOf(container);
    assert.ok(input, "the number half is a tel input");

    const offenders = classesOf(input).filter((c) => DIRECTIONAL.test(c));
    assert.deepEqual(
      offenders,
      [],
      `a tel input has its own direction; these do not mean what the panel means: ${offenders.join(" ")}`,
    );
  });
}

test("the two halves sit in an LTR island, so the code stays before the number in Persian", () => {
  const { container } = renderPanel(<Harness />, { locale: "fa" });
  const wrapper = telOf(container).parentElement;
  assert.ok(wrapper);
  assert.equal(wrapper.getAttribute("dir"), "ltr");
});

test("the dialling code is named, so it does not announce as an unlabelled combo box", () => {
  const { container } = renderPanel(<Harness />);
  assert.equal(container.querySelector("select")?.getAttribute("aria-label"), "Dialling code");
});

test("no codes offered falls back to the short list, in order", () => {
  const { container } = renderPanel(<Harness />);
  const offered = [...container.querySelectorAll("option")].map((option) => option.value);
  assert.deepEqual(offered, [...FALLBACK_DIALLING_CODES]);
});

test("a caller's codes replace the fallback rather than joining it", () => {
  const { container } = renderPanel(<Harness codes={["+41", "+43"]} />);
  const offered = [...container.querySelectorAll("option")].map((option) => option.value);
  assert.deepEqual(offered, ["+41", "+43"]);
});

test("typing Persian digits leaves as one canonical Latin value", () => {
  const { container } = renderPanel(<Harness />, { locale: "fa" });
  fireEvent.change(telOf(container), { target: { value: "۰۹۱۲ ۳۴۵" } });
  // The trunk `0` is dropped. This line used to assert `+980912345`,
  // which is the defect: a test that wrote down what the code did.
  assert.equal(storedOf(container), "+98912345");
});

test("the field keeps what was typed while it is being typed, and shows the stored form after", () => {
  const { container } = renderPanel(<Harness />);
  const tel = telOf(container);

  // A lone trunk `0` stores nothing yet — and must not vanish from the field,
  // or the key looks dead.
  fireEvent.change(tel, { target: { value: "0" } });
  assert.equal(storedOf(container), "");
  assert.equal(tel.value, "0");

  fireEvent.change(tel, { target: { value: "0912 345 6789" } });
  assert.equal(storedOf(container), "+989123456789");
  assert.equal(tel.value, "0912 345 6789");

  // Leaving the field shows what was kept, so nobody is surprised later —
  // grouped, and without the trunk `0`, which was never stored.
  fireEvent.blur(tel);
  assert.equal(tel.value, "912 345 6789");
});

test("a pasted international number keeps the selected code once", () => {
  const { container } = renderPanel(<Harness />);
  // A paste, as a person does it: the template keeps digits only, so the
  // prefix has to be read before it sees them.
  fireEvent.paste(telOf(container), { clipboardData: { getData: () => "+98 912 345 6789" } });
  assert.equal(storedOf(container), "+989123456789");
  fireEvent.paste(telOf(container), { clipboardData: { getData: () => "۰۰۹۸ ۹۱۲ ۳۴۵ ۶۷۸۹" } });
  assert.equal(storedOf(container), "+989123456789");
});

test("changing the code re-joins the same digits under the new code", () => {
  const { container } = renderPanel(<Harness initial="+989123456789" />);
  fireEvent.change(container.querySelector("select") as HTMLSelectElement, {
    target: { value: "+44" },
  });
  assert.equal(storedOf(container), "+449123456789");
});

test("emptying the digits stores nothing, never a bare code", () => {
  const { container } = renderPanel(<Harness initial="+989123456789" />);
  fireEvent.change(telOf(container), { target: { value: "" } });
  assert.equal(storedOf(container), "");
});

test("read-only renders the code as a read-only input, and neither half leaves the tab order", () => {
  // schema-forms' shapes: the number is the platform's own `readonly`, and the
  // code renders its value into the same read-only input SELECT uses — shape 3
  // through shape 1's mechanism — instead of a disabled select beside a
  // full-opacity field, which would be two claims about one value.
  const { container } = renderPanel(<Harness initial="+989123456789" readOnly />);

  assert.equal(container.querySelector("select"), null);
  const code = container.querySelector('input[aria-label="Dialling code"]') as HTMLInputElement;
  assert.ok(code, "the code half is still on screen");
  assert.equal(code.readOnly, true);
  assert.equal(code.value, "+98");
  assert.equal(code.disabled, false);

  const input = telOf(container);
  assert.equal(input.readOnly, true);
  assert.equal(input.disabled, false);
  assert.equal(input.value, "912 345 6789");
});

test("FormField's readOnly reaches the code half when the caller says nothing", () => {
  // The treatment is FormField's, and sixteen of eighteen controls staying
  // silent is what a per-control decision cost. A caller who set the
  // field read-only and not the control must not get a live select beside a
  // read-only number.
  function FieldHarness() {
    const [value, setValue] = React.useState("+989123456789");
    return (
      <FormField label="Phone" readOnly>
        <PhoneInput value={value} onChange={setValue} label="Dialling code" />
      </FormField>
    );
  }
  const { container } = renderPanel(<FieldHarness />);
  assert.equal(container.querySelector("select"), null);
  assert.equal(telOf(container).readOnly, true);
});

test("the number half asks for the phone keyboard and the national autofill", () => {
  const { container } = renderPanel(<Harness />);
  const input = telOf(container);
  assert.equal(input.getAttribute("inputmode"), "tel");
  assert.equal(input.getAttribute("autocomplete"), "tel-national");
});

test("a fork's grouping draws the digits, in the reader's own digit set", () => {
  const { container } = renderPanel(
    <Harness initial="+442079460000" codes={[{ code: "+44", grouping: [2, 4, 4] }]} />,
    { locale: "fa" },
  );
  assert.equal(telOf(container).value, "۲۰ ۷۹۴۶ ۰۰۰۰");
  assert.equal(storedOf(container), "+442079460000");
});
