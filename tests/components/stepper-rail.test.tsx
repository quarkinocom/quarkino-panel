/**
 * The rail turns vertical when its own box is narrow. jsdom evaluates no
 * container query, so what is held is the markup that makes it one: the root
 * is a container, and every part that changes direction carries its
 * `@max-stepper` class. Whether it flips at 559px and not at 560px is measured
 * in a browser.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { Stepper } from "../../src/components/ui/stepper.tsx";

const STEPS = [
  { id: "one", label: "Account" },
  { id: "two", label: "Details" },
];

function render(treatment?: "rail" | "inline") {
  return renderPanel(
    <Stepper
      steps={STEPS}
      current="one"
      onCurrentChange={() => {}}
      label="Setup"
      treatment={treatment}
    >
      <p>Panel</p>
    </Stepper>,
  );
}

test("the stepper is a container, so the rail asks its own width", () => {
  const { container } = render();
  assert.ok(container.firstElementChild?.firstElementChild?.classList.contains("@container"));
});

test("the rail's list, items, connector and label all change direction together", () => {
  const { container } = render();
  const list = container.querySelector("ol");
  assert.ok(list?.classList.contains("@max-stepper:flex-col"));
  const item = list?.querySelector("li");
  assert.ok(item?.classList.contains("@max-stepper:flex"));
  assert.ok(item?.querySelector(".\\@max-stepper\\:self-stretch"), "the marker column stretches");
  assert.ok(item?.querySelector(".\\@max-stepper\\:w-px"), "the connector becomes a vertical line");
});

test("the other treatments are not touched", () => {
  const { container } = render("inline");
  assert.doesNotMatch(container.querySelector("ol")?.className ?? "", /@max-stepper/);
});
