/**
 * Content fades in over a skeleton that was on screen, and only then.
 *
 * Time is mocked, as `useDelayedFlag.test.tsx` does it: the whole question is
 * which side of the 200ms threshold the answer arrived on.
 */
import assert from "node:assert/strict";
import test, { mock } from "node:test";
import * as React from "react";
import { act } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { Section, type SectionStatus } from "../../src/components/ui/section.tsx";

const view = (status: SectionStatus) => (
  <Section status={status} aria-label="Region">
    <p>Content</p>
  </Section>
);
const revealed = (container: HTMLElement) =>
  container.querySelector("section")?.classList.contains("animate-reveal") ?? false;

test("an answer under the threshold arrives at once — nothing to fade from", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const { container, rerender } = renderPanel(view("loading"));
  act(() => mock.timers.tick(150));
  rerender(view("ready"));
  assert.equal(revealed(container), false);
  mock.timers.reset();
});

test("an answer after the skeleton was drawn fades in, and the next load starts clean", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const { container, rerender } = renderPanel(view("loading"));
  act(() => mock.timers.tick(200));
  act(() => mock.timers.tick(600));
  rerender(view("ready"));
  assert.equal(revealed(container), true);
  assert.equal(container.textContent, "Content");
  // The skeleton's own hold has run out, so the next load starts from nothing
  // on screen. (Inside the hold the skeleton would still be up, and a reveal
  // after it would be right.)
  act(() => mock.timers.tick(1));

  // Loading again drops the class, so the reveal after it runs again.
  rerender(view("loading"));
  assert.equal(revealed(container), false);
  act(() => mock.timers.tick(150));
  rerender(view("ready"));
  // This load was quick: the previous one's skeleton does not count for it.
  assert.equal(revealed(container), false);
  mock.timers.reset();
});

test("an error after a drawn skeleton fades in too — any answer replaces it", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const { container, rerender } = renderPanel(view("loading"));
  act(() => mock.timers.tick(800));
  rerender(
    <Section status="error" aria-label="Region">
      {null}
    </Section>,
  );
  assert.equal(revealed(container), true);
  mock.timers.reset();
  void React;
});
