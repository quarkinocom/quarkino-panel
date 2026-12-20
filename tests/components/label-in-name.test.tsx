import assert from "node:assert/strict";
import test from "node:test";

/**
 * WCAG 2.5.3, Label in Name. A voice-control user says what they see,
 * so a control's name has to contain the words it shows.
 *
 * Three controls said something else: the Editor's style menu showed "Body"
 * and was called "Paragraph style"; a picker trigger showed the chosen date
 * and was called by its label alone; a Stepper marker showed "2" and was called
 * by the label beside it. Each is held here in the shape it was fixed in, and
 * in Persian as well — the Persian word on screen has to be inside the Persian
 * name.
 */
import * as React from "react";
import { act, screen } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import EditorSurface from "../../src/components/ui/editor-surface.tsx";
import { DatePicker } from "../../src/components/ui/date-picker.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { Stepper } from "../../src/components/ui/stepper.tsx";
import { TimePicker } from "../../src/components/ui/time-picker.tsx";
import { Toolbar } from "../../src/components/ui/toolbar.tsx";

const settle = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

for (const [locale, shown, label] of [
  ["en", "Body", "Paragraph style"],
  ["fa", "متن", "سبک پاراگراف"],
] as const) {
  test(`the Editor's style menu is named by the style it shows, then what it is (${locale})`, async () => {
    const view = renderPanel(<EditorSurface value="<p>Text</p>" onChange={() => {}} />, {
      locale,
    });
    await settle();
    const menu = view.container.querySelector<HTMLButtonElement>(
      ".toolbar-button[data-text='true']",
    );
    assert.ok(menu, "the style menu renders");
    assert.equal(menu.querySelector("span:not([hidden])")?.textContent, shown);
    // The name starts with the word on screen and still says what the control is.
    assert.ok(screen.getByRole("button", { name: `${shown} ${label}` }));
    view.unmount();
  });
}

test("a toolbar control that shows a glyph keeps its label as its name", () => {
  const view = renderPanel(
    <Toolbar
      label="Formatting"
      items={[
        { key: "bold", label: "Bold", icon: <svg aria-hidden="true" />, onSelect: () => {} },
        { key: "size", label: "Text size", text: "Large", onSelect: () => {} },
      ]}
    />,
  );
  assert.ok(view.getByRole("button", { name: "Bold" }));
  assert.ok(view.getByRole("button", { name: "Large Text size" }));
  view.unmount();
});

test("a picker named by aria-label says the label and then what it shows", () => {
  const view = renderPanel(
    <>
      <DatePicker
        mode="range"
        aria-label="Created"
        value={{ from: "2026-09-01", to: "2026-09-30" }}
        onValueChange={() => {}}
        placeholder="Created"
      />
      <TimePicker aria-label="Opens" value="09:30" onValueChange={() => {}} />
    </>,
  );
  const [date, time] = view.container.querySelectorAll("button[aria-haspopup='dialog']");
  assert.ok(date && time);
  const dateShown = date.querySelector(":scope > span:not([hidden])")?.textContent ?? "";
  assert.ok(dateShown.length > 0);
  assert.ok(screen.getByRole("button", { name: `Created ${dateShown}` }));
  assert.ok(screen.getByRole("button", { name: /^Opens .*9:30/ }));
  view.unmount();
});

test("a picker whose placeholder is its own name says it once", () => {
  const view = renderPanel(
    <DatePicker
      mode="range"
      aria-label="Created"
      value={{ from: null, to: null }}
      onValueChange={() => {}}
      placeholder="Created"
    />,
  );
  assert.ok(screen.getByRole("button", { name: "Created" }));
  view.unmount();
});

test("a picker inside a FormField is named by the field's label and then its value", () => {
  const view = renderPanel(
    <FormField label="Due date">
      <DatePicker value="2026-09-23" onValueChange={() => {}} />
    </FormField>,
  );
  const trigger = view.container.querySelector<HTMLButtonElement>("button[aria-haspopup='dialog']");
  const shown = trigger?.querySelector(":scope > span:not([hidden])")?.textContent ?? "";
  assert.ok(shown.length > 0);
  // Before an earlier issue the name was "Due date" and the date was never announced.
  assert.ok(screen.getByRole("button", { name: `Due date ${shown}` }));
  view.unmount();
});

test("a Stepper marker is named by the number it shows, then its step", () => {
  const view = renderPanel(
    <Stepper
      label="Setup"
      current="two"
      onCurrentChange={() => {}}
      steps={[
        { id: "one", label: "Account" },
        { id: "two", label: "Profile", description: "Tell us who you are" },
        { id: "three", label: "Review" },
      ]}
    >
      <p>Step body</p>
    </Stepper>,
  );
  // "2" is what a voice-control user sees on the marker, so it opens the name.
  const marker = screen.getByRole("button", { name: /^2 Profile/ });
  // The description describes rather than names, in every treatment.
  const described = marker.getAttribute("aria-describedby");
  assert.ok(described);
  assert.equal(document.getElementById(described)?.textContent, "Tell us who you are");
  view.unmount();
});

test("under fa the marker shows, and is named by, the Persian number", () => {
  const view = renderPanel(
    <Stepper
      label="Setup"
      current="two"
      onCurrentChange={() => {}}
      steps={[
        { id: "one", label: "Account" },
        { id: "two", label: "Profile" },
        { id: "three", label: "Review" },
      ]}
    >
      <p>Step body</p>
    </Stepper>,
    { locale: "fa" },
  );
  // The digit a Persian reader sees is the digit voice control has to say, so
  // the name and the drawing change together.
  assert.ok(screen.getByRole("button", { name: /^۲ Profile/ }));
  assert.equal(screen.queryByRole("button", { name: /^2 / }), null);
  view.unmount();
});
