/**
 * The wiring `masked-input-mask.test.ts` cannot reach: what the box holds,
 * what leaves the component, and where the caret ends up after React has had
 * its turn.
 *
 * The last of those is the reason this file exists rather than the template
 * tests being enough. `applyMaskEdit` decides where the caret *should* go; the
 * defect is that a controlled input assigned a reformatted value moves it back
 * to the end regardless, and only a mounted component and a real DOM selection
 * can show that the write-back holds.
 */
import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";
import { act } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { MaskedInput } from "../../src/components/ui/masked-input.tsx";

const GROUPED = "#### #### #### ####";

const boxOf = (container: HTMLElement) => container.querySelector("input") as HTMLInputElement;

/**
 * One edit, the way the browser delivers it: the box already holds the new
 * string with the caret in it, and `inputType` says what the gesture was.
 *
 * The value goes in through the **prototype's** setter rather than the
 * instance's, because React patches the instance one to track what it last
 * saw. Assigning through the patched setter updates that record, React then
 * concludes nothing changed, and **no handler runs at all** — the component
 * looks inert and the failure names the value rather than the event.
 * `fireEvent.change` reaches for the prototype setter for the same reason, and
 * is not usable here only because it would put the caret back at the end of
 * the field before the event went out.
 */
const nativeValue = Object.getOwnPropertyDescriptor(
  window.HTMLInputElement.prototype,
  "value",
)!.set!;

function edit(box: HTMLInputElement, value: string, caret: number, inputType = "insertText") {
  act(() => {
    nativeValue.call(box, value);
    box.setSelectionRange(caret, caret);
    // `window.InputEvent`, not the bare global: `tests/support/dom.ts` copies
    // the handful of jsdom constructors the suite needs onto `globalThis` and
    // this is not one of them.
    box.dispatchEvent(new window.InputEvent("input", { bubbles: true, inputType }));
  });
}

function Harness({ mask = GROUPED, initial = "" }: { mask?: string; initial?: string }) {
  const [value, setValue] = React.useState(initial);
  return (
    <>
      <MaskedInput mask={mask} value={value} onValueChange={setValue} />
      <output>{value}</output>
    </>
  );
}

test("the box holds the drawn value and the caller is handed the stored one", () => {
  const view = renderPanel(<Harness />);
  const box = boxOf(view.container);

  edit(box, "1234567", 7);

  assert.equal(box.value, "1234 567");
  // The whole rule the issue states: a mask is a presentation, and what is
  // stored is what was typed.
  assert.equal(view.container.querySelector("output")?.textContent, "1234567");
});

test("the caret stays where the operator put it after a reformat", () => {
  const view = renderPanel(<Harness initial="12345678" />);
  const box = boxOf(view.container);
  assert.equal(box.value, "1234 5678");

  // A 9 typed after the second character. Without the write-back the browser
  // puts the caret at the end of the field and the middle becomes uneditable.
  edit(box, "12934 5678", 3);

  assert.equal(box.value, "1293 4567 8");
  assert.equal(box.selectionStart, 3);
});

test("Backspace over a separator removes a character rather than nothing", () => {
  const view = renderPanel(<Harness initial="12345678" />);
  const box = boxOf(view.container);

  // The browser has already removed the space and put the caret in its place.
  edit(box, "12345678", 4, "deleteContentBackward");

  assert.equal(box.value, "1235 678");
  assert.equal(view.container.querySelector("output")?.textContent, "1235678");
});

test("a refused character never reaches the box", () => {
  const view = renderPanel(<Harness initial="1234" />);
  const box = boxOf(view.container);

  edit(box, "12a34", 3);

  // No re-render happens — the stored value did not change — so this is the
  // case the write-back exists for on its own.
  assert.equal(box.value, "1234");
  assert.equal(box.selectionStart, 2);
});

test("a Persian keyboard fills the field", () => {
  const view = renderPanel(<Harness />, { locale: "fa" });
  const box = boxOf(view.container);

  edit(box, "۱۲۳۴۵", 5);

  assert.equal(box.value, "1234 5");
  assert.equal(view.container.querySelector("output")?.textContent, "12345");
});

test("the keyboard and the placeholder come off the template", () => {
  const digits = renderPanel(<MaskedInput mask={GROUPED} />);
  const digitBox = boxOf(digits.container);
  assert.equal(digitBox.getAttribute("inputmode"), "numeric");
  assert.equal(digitBox.getAttribute("placeholder"), "0000 0000 0000 0000");

  const hex = renderPanel(<MaskedInput mask="XX:XX:XX" />);
  const hexBox = boxOf(hex.container);
  // A keypad cannot type B, so a hex template must not ask for one.
  assert.equal(hexBox.getAttribute("inputmode"), "text");
  assert.equal(hexBox.getAttribute("placeholder"), "00:00:00");
});

test("the value a caller hands over is cleaned through the template", () => {
  // Lower-case hex, the separators still in it, and more than the template
  // holds — all of it arrives as what typing it would have produced.
  const view = renderPanel(<MaskedInput mask="XX:XX:XX" value="00:1b:44:11" />);
  assert.equal(boxOf(view.container).value, "00:1B:44");
});

test("the control is an LTR island in a right-to-left panel", () => {
  // A drawn value is positional, and the bidi algorithm reorders mixed
  // digit-and-letter runs inside an RTL paragraph. The direction sits on the
  // wrapper so the glyph and the padding cannot resolve against opposite ones.
  const view = renderPanel(<MaskedInput mask="XX:XX:XX" value="001B44" />, { locale: "fa" });
  const wrapper = boxOf(view.container).parentElement as HTMLElement;
  assert.equal(wrapper.getAttribute("dir"), "ltr");
});

test("read-only keeps the value reachable and does not disable it", () => {
  const view = renderPanel(<MaskedInput mask={GROUPED} value="12345678" readOnly />);
  const box = boxOf(view.container);

  assert.equal(box.readOnly, true);
  // The distinction `schema-forms` is explicit about: read-only is the server
  // saying the value is shown rather than collected, and it keeps the tab stop
  // a value somebody is meant to read still needs.
  assert.equal(box.disabled, false);
});
