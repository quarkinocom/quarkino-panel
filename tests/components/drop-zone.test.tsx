import assert from "node:assert/strict";
import test from "node:test";

/**
 * The claims about `DropZone` that are about the DOM rather than about
 * arithmetic — the arithmetic is in `drop-zone-drag.test.ts`.
 *
 * Two of them are the whole reason the component is shaped the way it is:
 * **the zone adds no tab stop**, and **a file drag is cancelled even while the
 * zone is disabled**. The second is the one that would never be noticed in
 * review: without it the browser handles the drop, navigates away to display
 * the file, and takes the half-filled form with it.
 */
import * as React from "react";
import { createEvent, fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { DropZone } from "../../src/components/ui/drop-zone.tsx";

/**
 * A `DataTransfer` jsdom will hand to a React synthetic event.
 *
 * jsdom has no constructor for one, and the parts that matter here are exactly
 * the parts a real drop carries: what it says it holds, and where the browser
 * is told to put it.
 *
 * It has to be *defined* on the event rather than passed to `fireEvent` as an
 * init: `dataTransfer` is an own accessor on jsdom's `DragEvent`, so the
 * assignment `fireEvent` would make is swallowed and every handler sees
 * `undefined`. That failure looks exactly like a drop zone that ignores drops.
 */
function transfer(options: {
  types?: string[];
  files?: File[];
  items?: { kind: string; file: File | null; directory?: boolean }[];
}) {
  return {
    types: options.types ?? ["Files"],
    files: options.files ?? [],
    items: (options.items ?? []).map((item) => ({
      kind: item.kind,
      getAsFile: () => item.file,
      webkitGetAsEntry: () => ({ isDirectory: item.directory === true }),
    })),
    dropEffect: "uninitialized",
  };
}

const png = (name: string) => new File(["x"], name, { type: "image/png" });

type DragName = "drop" | "dragOver" | "dragEnter" | "dragLeave";

/** Dispatches one drag event and reports whether the component cancelled it. */
function drag(node: Element, name: DragName, data: ReturnType<typeof transfer>): boolean {
  const event = createEvent[name](node);
  Object.defineProperty(event, "dataTransfer", { value: data });
  return !fireEvent(node, event);
}

const zone = (props: Partial<React.ComponentProps<typeof DropZone>> = {}) => (
  <DropZone data-testid="zone" label="Drag files here" onFiles={() => {}} {...props}>
    <button type="button">Choose a file</button>
  </DropZone>
);

test("the zone adds no tab stop of its own", () => {
  // `react-dropzone`'s `getRootProps()` puts `tabIndex={0}` on the root and a
  // second hidden file input inside it. `MediaField` already carries a comment
  // about the screen-reader finding that removed exactly that pair.
  const view = renderPanel(zone());
  const focusable = view.container.querySelectorAll("[tabindex], button, input, a[href]");
  assert.equal(focusable.length, 1);
  assert.equal(focusable[0].tagName, "BUTTON");
  view.unmount();
});

test("a dropped file reaches onFiles", () => {
  const seen: string[] = [];
  const view = renderPanel(zone({ onFiles: (files) => seen.push(...files.map((f) => f.name)) }));
  drag(
    view.getByTestId("zone"),
    "drop",
    transfer({ items: [{ kind: "file", file: png("a.png") }] }),
  );
  assert.deepEqual(seen, ["a.png"]);
  view.unmount();
});

test("a dropped folder is reported as a folder and never as a file", () => {
  const files: string[] = [];
  let folders = 0;
  const view = renderPanel(
    zone({
      onFiles: (dropped) => files.push(...dropped.map((f) => f.name)),
      onDirectory: (count) => {
        folders += count;
      },
    }),
  );
  drag(
    view.getByTestId("zone"),
    "drop",
    transfer({
      items: [
        { kind: "file", file: png("holiday"), directory: true },
        { kind: "file", file: png("a.png") },
      ],
    }),
  );
  assert.deepEqual(files, ["a.png"]);
  assert.equal(folders, 1);
  view.unmount();
});

test("a drop on a disabled zone hands over nothing", () => {
  let called = false;
  const view = renderPanel(
    zone({
      disabled: true,
      onFiles: () => {
        called = true;
      },
    }),
  );
  drag(
    view.getByTestId("zone"),
    "drop",
    transfer({ items: [{ kind: "file", file: png("a.png") }] }),
  );
  assert.equal(called, false);
  view.unmount();
});

test("a disabled zone still cancels the drag, so the browser does not open the file", () => {
  // The defect this catches is not a broken drop zone — it is the panel
  // disappearing. An uncancelled `dragover` leaves the drop to the browser,
  // which navigates to the file and takes the form with it.
  const view = renderPanel(zone({ disabled: true }));
  const data = transfer({});
  assert.equal(drag(view.getByTestId("zone"), "dragOver", data), true);
  assert.equal(data.dropEffect, "none", "and the cursor says so before the pointer is released");
  view.unmount();
});

test("an enabled zone asks for a copy", () => {
  const view = renderPanel(zone());
  const data = transfer({});
  drag(view.getByTestId("zone"), "dragOver", data);
  assert.equal(data.dropEffect, "copy");
  view.unmount();
});

test("a drag of text is left alone entirely", () => {
  // Not cancelled, not lit up: dragging selected text over the panel is not
  // this component's business, and claiming it would break dropping text into
  // an input that happens to sit inside the zone.
  const view = renderPanel(zone());
  const root = view.getByTestId("zone");
  assert.equal(drag(root, "dragOver", transfer({ types: ["text/plain"] })), false);
  drag(root, "dragEnter", transfer({ types: ["text/plain"] }));
  assert.equal(root.hasAttribute("data-drag-active"), false);
  view.unmount();
});

test("the label changes while a file drag is over the zone, and changes back", () => {
  const view = renderPanel(zone({ activeLabel: "Drop them to upload" }));
  const root = view.getByTestId("zone");
  drag(root, "dragEnter", transfer({}));
  assert.equal(root.hasAttribute("data-drag-active"), true);
  assert.match(root.textContent ?? "", /Drop them to upload/);
  drag(root, "dragLeave", transfer({}));
  assert.equal(root.hasAttribute("data-drag-active"), false);
  assert.match(root.textContent ?? "", /Drag files here/);
  view.unmount();
});

test("a disabled zone says why rather than falling silent", () => {
  const view = renderPanel(zone({ disabled: true, disabledLabel: "This field is full" }));
  assert.match(view.container.textContent ?? "", /This field is full/);
  view.unmount();
});
