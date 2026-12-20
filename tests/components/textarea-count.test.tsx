import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent } from "@testing-library/react";
import * as React from "react";

import { FormField } from "../../src/components/ui/form-field.tsx";
import { Textarea } from "../../src/components/ui/textarea.tsx";
import { renderPanel } from "../support/render.tsx";

/** The count, in the reader's digits, and said aloud only near the limit. */

test("the count is drawn in the reader's digits and joins the description", () => {
  const view = renderPanel(
    <FormField label="یادداشت" description="کوتاه بنویسید.">
      <Textarea showCount maxLength={120} defaultValue={"ا".repeat(24)} />
    </FormField>,
    { locale: "fa" },
  );
  const box = view.container.querySelector("textarea")!;
  const ids = (box.getAttribute("aria-describedby") ?? "").split(" ");
  const said = ids.map((id) => document.getElementById(id)?.textContent);
  assert.ok(said.includes("کوتاه بنویسید."), "the field's own description was dropped");
  assert.ok(said.includes("۲۴ / ۱۲۰"), `the count is not in the description: ${said.join(" | ")}`);
  view.unmount();
});

test("the remainder is silent until the last tenth, then said as it changes", () => {
  const view = renderPanel(<Textarea showCount maxLength={100} defaultValue={"a".repeat(80)} />, {
    locale: "en",
  });
  const box = view.container.querySelector("textarea")!;
  const live = view.container.querySelector('[aria-live="polite"]')!;
  assert.equal(live.textContent, "");

  box.value = "a".repeat(93);
  fireEvent.input(box);
  assert.equal(live.textContent, "7 characters left");
  assert.equal(view.container.querySelector("p")!.textContent, "93 / 100");

  box.value = "a".repeat(100);
  fireEvent.input(box);
  assert.equal(live.textContent, "No characters left");
  view.unmount();
});

test("without a limit there is no count, and a controlled value counts from the prop", () => {
  const none = renderPanel(<Textarea showCount />, { locale: "en" });
  assert.equal(none.container.querySelector("p"), null);
  none.unmount();

  const view = renderPanel(<Textarea showCount maxLength={10} value="abc" onChange={() => {}} />, {
    locale: "en",
  });
  assert.equal(view.container.querySelector("p")!.textContent, "3 / 10");
  view.unmount();
});

test("autoGrow sets the rows the bounds are drawn from", () => {
  const view = renderPanel(<Textarea autoGrow rows={3} maxRows={8} />, { locale: "en" });
  const box = view.container.querySelector("textarea")!;
  assert.match(box.className, /field-grow/);
  assert.equal(box.style.getPropertyValue("--field-rows"), "3");
  assert.equal(box.style.getPropertyValue("--field-max-rows"), "8");
  view.unmount();
});
