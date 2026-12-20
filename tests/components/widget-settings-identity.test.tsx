import assert from "node:assert/strict";
import test from "node:test";

/**
 * What one operator decided about one tile, and the two absences it has to keep
 * apart.
 *
 * A widget with no override is one nobody touched. A widget whose title is
 * explicitly `null` is one somebody renamed and then cleared. `layoutOf` reads
 * that difference with `in` and the endpoint acts on it, so the dialog that
 * produces the patch is where it has to be got right.
 */
import userEvent from "@testing-library/user-event";
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { WidgetSettings } from "../../src/components/ui/widget-settings.tsx";
import type { WidgetOverride } from "../../src/lib/dashboard/types.ts";

const SCHEMA = { limit: { type: "integer", default: 10 } };

function open(override?: WidgetOverride, schema: unknown = SCHEMA) {
  const saved: WidgetOverride[] = [];
  const view = renderPanel(
    <WidgetSettings
      open
      onClose={() => {}}
      serverTitle="Open cases"
      override={override}
      schema={schema}
      onSave={(patch) => saved.push(patch)}
    />,
  );
  return { view, saved };
}

/** The name box, found by its label rather than by its position in the dialog. */
function nameBox(view: ReturnType<typeof renderPanel>): HTMLInputElement {
  return view.getByRole("textbox", { name: /Name/ }) as HTMLInputElement;
}

test("an untouched widget opens with an empty box and the server's name behind it", () => {
  const { view } = open();
  const box = nameBox(view);

  // Empty, not pre-filled with the server's title: a box already holding the
  // name makes "I have not renamed this" and "I renamed it to what it already
  // said" the same state, and those are two different things to the endpoint.
  assert.equal(box.value, "");
  assert.equal(box.getAttribute("placeholder"), "Open cases");
  view.unmount();
});

test("a renamed widget opens holding the operator's own name", () => {
  const { view } = open({ title: "My open cases" });
  assert.equal(nameBox(view).value, "My open cases");
  view.unmount();
});

test("clearing the box asks for the server's name back, explicitly", async () => {
  const { view, saved } = open({ title: "My open cases" });
  const user = userEvent.setup();

  await user.clear(nameBox(view));
  await user.click(view.getByRole("button", { name: /Save/ }));

  // `null`, never `undefined` and never the empty string. Absent would mean
  // "leave the rename alone" and would be a silent no-op; the empty string
  // would be a widget with no name at all.
  assert.equal(saved.length, 1);
  assert.equal(saved[0].title, null);
  view.unmount();
});

test("the name is capped where the contract caps it", () => {
  const { view } = open();
  assert.equal(nameBox(view).getAttribute("maxlength"), "80");
  view.unmount();
});

test("an accent is offered by number, never by hue and never by status", async () => {
  const { view, saved } = open();
  const user = userEvent.setup();

  // The names a screen reader gets. A hue is a lie after a rebrand and a status
  // is a claim about the widget, which the tile makes in words elsewhere.
  const swatches = view.getAllByRole("radio").filter((el) => /Accent \d/.test(el.ariaLabel ?? ""));
  assert.equal(swatches.length, 6);

  await user.click(swatches[2]);
  assert.equal(swatches[2].getAttribute("aria-checked"), "true");

  await user.click(view.getByRole("button", { name: /Save/ }));
  assert.equal(saved[0].color, "accent-3");
  view.unmount();
});

test("a widget whose schema is refused can still be renamed", async () => {
  // The reason the identity half sits outside the `parsed.ok` branch. A schema
  // this form cannot read whole is a reason the *options* are unavailable, not
  // a reason an operator cannot name their own tile — and before this the
  // dialog offered such a widget nothing at all, not even a Save button.
  const { view, saved } = open(undefined, { window: { type: "string", pattern: "^a" } });
  const user = userEvent.setup();

  await user.type(nameBox(view), "Mine");
  await user.click(view.getByRole("button", { name: /Save/ }));

  assert.equal(saved[0].title, "Mine");
  // And no config, because there is no readable schema to have produced one.
  assert.equal("config" in saved[0], false);
  view.unmount();
});
