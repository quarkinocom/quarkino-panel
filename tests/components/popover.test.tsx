import assert from "node:assert/strict";
import test from "node:test";

/**
 * The one thing reading `popover.tsx` cannot settle: that the association
 * actually lands on the rendered panel.
 *
 * `popover-labelling.test.ts` proves the decision. This proves the wiring —
 * that `PopoverHeader` reaches the panel above it and that the id it points at
 * is an element that exists. Those are two different failures, and a component
 * that got the second one wrong would pass every assertion in the first file.
 *
 * No geometry here, and none possible: the collision padding, the height cap
 * and whether the body scrolls inside a pinned header and footer were checked
 * in a browser, because jsdom lays nothing out.
 */
import * as React from "react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import {
  Popover,
  PopoverBody,
  PopoverContent,
  PopoverFooter,
  PopoverHeader,
  PopoverTrigger,
} from "../../src/components/ui/popover.tsx";

/* Radix renders the panel only once it is open, so every case opens it. */

test("a header names the panel, and the id it points at exists", async () => {
  const user = userEvent.setup();
  const screen = renderPanel(
    <Popover>
      <PopoverTrigger>trigger</PopoverTrigger>
      <PopoverContent layout="sections">
        <PopoverHeader title="Panel heading" description="One sentence." closeLabel="Close" />
        <PopoverBody>body</PopoverBody>
        <PopoverFooter>footer</PopoverFooter>
      </PopoverContent>
    </Popover>,
  );

  await user.click(screen.getByText("trigger"));

  const panel = await screen.findByRole("dialog");
  const labelledBy = panel.getAttribute("aria-labelledby");
  const describedBy = panel.getAttribute("aria-describedby");

  assert.ok(labelledBy, "the panel carries an aria-labelledby");
  // A dangling reference is the failure this is really about: it looks named
  // and announces as nothing.
  assert.equal(document.getElementById(labelledBy)?.textContent, "Panel heading");
  assert.ok(describedBy);
  assert.equal(document.getElementById(describedBy)?.textContent, "One sentence.");

  // The accessible name is the visible heading, which is what a screen reader
  // and a voice-control user have to agree on.
  assert.equal(panel.getAttribute("aria-label"), null);
});

test("a panel with no header points at nothing and keeps the caller's label", async () => {
  const user = userEvent.setup();
  const screen = renderPanel(
    <Popover>
      <PopoverTrigger>trigger</PopoverTrigger>
      <PopoverContent aria-label="Filters">
        <p>body</p>
      </PopoverContent>
    </Popover>,
  );

  await user.click(screen.getByText("trigger"));

  const panel = await screen.findByRole("dialog");
  assert.equal(panel.getAttribute("aria-labelledby"), null);
  assert.equal(panel.getAttribute("aria-label"), "Filters");
});

test("the header's close button has a name and closes the panel", async () => {
  const user = userEvent.setup();
  const screen = renderPanel(
    <Popover>
      <PopoverTrigger>trigger</PopoverTrigger>
      <PopoverContent layout="sections">
        <PopoverHeader title="Panel heading" closeLabel="Close" />
        <PopoverBody>body</PopoverBody>
      </PopoverContent>
    </Popover>,
  );

  await user.click(screen.getByText("trigger"));
  await screen.findByRole("dialog");

  // Named, because it is icon-only — the source it came from had a bare glyph.
  const close = screen.getByRole("button", { name: "Close" });
  await user.click(close);

  assert.equal(screen.queryByRole("dialog"), null);
});

test("a header rendered without a description leaves describedby off", async () => {
  const user = userEvent.setup();
  const screen = renderPanel(
    <Popover>
      <PopoverTrigger>trigger</PopoverTrigger>
      <PopoverContent layout="sections">
        <PopoverHeader title="Panel heading" />
        <PopoverBody>body</PopoverBody>
      </PopoverContent>
    </Popover>,
  );

  await user.click(screen.getByText("trigger"));

  const panel = await screen.findByRole("dialog");
  assert.ok(panel.getAttribute("aria-labelledby"));
  assert.equal(panel.getAttribute("aria-describedby"), null);
});
