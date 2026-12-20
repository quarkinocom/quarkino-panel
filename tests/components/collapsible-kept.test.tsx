import assert from "node:assert/strict";
import test from "node:test";

/**
 * A panel kept mounted keeps what was typed into it, and is inert while
 * closed; a trigger with an `openLabel` says what pressing it will do.
 */
import * as React from "react";
import { fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../../src/components/ui/collapsible.tsx";

function Sample({ keepMounted }: { keepMounted: boolean }) {
  return (
    <Collapsible defaultOpen>
      <CollapsibleTrigger openLabel="Hide">Show</CollapsibleTrigger>
      <CollapsibleContent keepMounted={keepMounted}>
        <input aria-label="Address" />
      </CollapsibleContent>
    </Collapsible>
  );
}

const trigger = (container: HTMLElement) => container.querySelector("button")!;
const field = (container: HTMLElement) =>
  container.querySelector<HTMLInputElement>('input[aria-label="Address"]');

test("kept mounted, a folded panel keeps what was typed, and is inert while closed", () => {
  const { container } = renderPanel(<Sample keepMounted />);
  fireEvent.change(field(container)!, { target: { value: "https://example.test/hook" } });

  fireEvent.click(trigger(container));
  const panel = field(container)!.closest("[data-state]")!;
  assert.equal(panel.getAttribute("data-state"), "closed");
  assert.ok(panel.hasAttribute("inert"), "a closed kept panel is inert");
  assert.equal(field(container)!.value, "https://example.test/hook");

  fireEvent.click(trigger(container));
  assert.equal(panel.hasAttribute("inert"), false);
  assert.equal(field(container)!.value, "https://example.test/hook");
});

test("by default the panel unmounts, as it always has", () => {
  const { container } = renderPanel(<Sample keepMounted={false} />);
  fireEvent.click(trigger(container));
  assert.equal(field(container), null);
});

test("openLabel swaps the words, and aria-expanded still carries the state", () => {
  const { container } = renderPanel(<Sample keepMounted={false} />);
  const button = trigger(container);
  assert.equal(button.textContent, "Hide");
  assert.equal(button.getAttribute("aria-expanded"), "true");
  fireEvent.click(button);
  assert.equal(button.textContent, "Show");
  assert.equal(button.getAttribute("aria-expanded"), "false");
});

test("a controlled collapsible's label follows the caller's value", () => {
  function Controlled() {
    const [open, setOpen] = React.useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          external
        </button>
        <Collapsible open={open} onOpenChange={setOpen}>
          <CollapsibleTrigger openLabel="Hide">Show</CollapsibleTrigger>
          <CollapsibleContent>panel</CollapsibleContent>
        </Collapsible>
      </>
    );
  }
  const { container } = renderPanel(<Controlled />);
  const [external, own] = container.querySelectorAll("button");
  assert.equal(own.textContent, "Show");
  fireEvent.click(external);
  assert.equal(own.textContent, "Hide");
});
