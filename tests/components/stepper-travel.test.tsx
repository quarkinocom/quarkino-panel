/**
 * The panel arrives from the side the operator moved towards, and the
 * move does not cost the focus Back and Next put in the panel. jsdom runs no
 * animation, so what is held is which side is named and that the panel is the
 * same element afterwards; the sign under `fa` is measured in a browser.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { Stepper } from "../../src/components/ui/stepper.tsx";

const STEPS = [
  { id: "one", label: "Account" },
  { id: "two", label: "Details" },
  { id: "three", label: "Review" },
];

function Harness() {
  const [current, setCurrent] = React.useState("one");
  return (
    <Stepper steps={STEPS} current={current} onCurrentChange={setCurrent} label="Setup">
      <p>Panel for {current}</p>
    </Stepper>
  );
}

const panelOf = (container: HTMLElement) =>
  container.querySelector('[role="group"][tabindex="-1"]') as HTMLElement;

test("arriving on the page is not travel; Next comes from the end and Back from the start", async () => {
  const user = userEvent.setup();
  const { container } = renderPanel(<Harness />);
  const panel = panelOf(container);
  assert.equal(panel.className.includes("animate-step-in"), false);

  await user.click(screen.getByRole("button", { name: "Next" }));
  assert.ok(panel.classList.contains("step-from-end"));
  assert.ok(panel.classList.contains("animate-step-in-b"));
  // The same element, so a form spanning the steps keeps what was typed, and
  // focus went where Back and Next have always put it.
  assert.equal(panelOf(container), panel);
  assert.equal(document.activeElement, panel);

  await user.click(screen.getByRole("button", { name: "Next" }));
  // A second move the same way restarts the animation by changing its name.
  assert.ok(panel.classList.contains("animate-step-in-a"));

  await user.click(screen.getByRole("button", { name: "Back" }));
  assert.ok(panel.classList.contains("step-from-start"));
  assert.ok(!panel.classList.contains("step-from-end"));
  assert.equal(document.activeElement, panel);
});
