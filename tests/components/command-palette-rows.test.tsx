import assert from "node:assert/strict";
import test from "node:test";

/**
 * A palette row's glyph and chord, and that the listbox an earlier issue repaired
 * is still one: options in groups, and nothing else a listbox may not hold.
 */
import * as React from "react";
import { act, waitFor } from "@testing-library/react";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";

import { renderPanel } from "../support/render.tsx";
import {
  CommandPaletteProvider,
  useCommandPalette,
} from "../../src/components/ui/command-palette.tsx";
import type { PaletteItem } from "../../src/lib/palette/types.ts";

const items: PaletteItem[] = [
  {
    id: "a",
    kind: "destination",
    label: "Overview",
    group: "Go",
    href: "#",
    icon: <svg data-testid="glyph" />,
  },
  { id: "b", kind: "action", label: "Save", group: "Do", run: () => {}, shortcut: "Mod+S" },
];

function Opener({ onReady }: { onReady: (open: () => void) => void }) {
  const palette = useCommandPalette();
  React.useEffect(() => onReady(() => palette?.open()), [palette, onReady]);
  return null;
}

async function openPalette() {
  let open: (() => void) | undefined;
  // Only a destination's `push` would be called, and nothing here chooses one.
  const noop = () => {};
  const router = {
    push: noop,
    replace: noop,
    refresh: noop,
    back: noop,
    forward: noop,
    prefetch: noop,
  } as unknown as AppRouterInstance;
  const view = renderPanel(
    <AppRouterContext.Provider value={router}>
      <CommandPaletteProvider items={items}>
        <Opener onReady={(fn) => (open = fn)} />
      </CommandPaletteProvider>
    </AppRouterContext.Provider>,
  );
  await act(async () => open?.());
  // The dialog is loaded on the first opening, so it is waited for rather than
  // expected at once.
  await waitFor(() => assert.ok(view.layerRoot.querySelector('[role="option"]')));
  return view;
}

const option = (root: HTMLElement, label: string) =>
  [...root.querySelectorAll<HTMLElement>('[role="option"]')].find((node) =>
    node.textContent?.includes(label),
  )!;

test("the icon is drawn, and hidden from a reader", async () => {
  const { layerRoot } = await openPalette();
  const glyph = option(layerRoot, "Overview").querySelector('[data-testid="glyph"]')!;
  assert.ok(glyph.closest('[aria-hidden="true"]'));
});

test("a shortcut is printed for the platform and announced once, through aria-keyshortcuts", async () => {
  const { layerRoot } = await openPalette();
  const save = option(layerRoot, "Save");
  // jsdom is not a Mac, so Mod is Control.
  assert.equal(save.getAttribute("aria-keyshortcuts"), "Control+S");
  const printed = save.querySelector("kbd")?.closest('[aria-hidden="true"]');
  assert.ok(printed, "the printed chord is hidden, so it is not read twice");
});

test("the highlighted row shows Enter where it has no chord of its own", async () => {
  const { layerRoot } = await openPalette();
  const overview = option(layerRoot, "Overview");
  const save = option(layerRoot, "Save");
  // Whichever row the palette opened on, move until Overview is the one.
  const input = layerRoot.querySelector("input")!;
  for (let step = 0; step < 2 && overview.getAttribute("aria-selected") !== "true"; step += 1) {
    await act(async () => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    });
  }
  assert.equal(overview.getAttribute("aria-selected"), "true");
  assert.match(overview.textContent ?? "", /↵/);
  // Save is not highlighted and shows its chord, never Enter.
  assert.doesNotMatch(save.textContent ?? "", /↵/);
  assert.match(save.textContent ?? "", /Ctrl\+S|Ctrl.*S/);
});

test("the listbox holds groups of options and nothing else", async () => {
  const { layerRoot } = await openPalette();
  const listbox = layerRoot.querySelector('[role="listbox"]')!;
  const options = listbox.querySelectorAll('[role="option"]');
  assert.equal(options.length, 2);
  for (const opt of options)
    assert.ok(opt.closest('[role="group"]'), "every option sits in a group");
  // The list markup between a group and its options is presentational, which
  // is what an earlier issue made it; the new glyph and chord live inside the option.
  for (const node of listbox.querySelectorAll("ul, li")) {
    assert.equal(node.getAttribute("role"), "none", node.outerHTML.slice(0, 80));
  }
});
