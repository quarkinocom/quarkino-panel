import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";

import { contextMenuCell } from "../../src/catalog/cells/ContextMenu.tsx";
import { setMediaQuery } from "../support/dom.ts";
import { renderPanel } from "../support/render.tsx";

/**
 * The catalogue told a tablet a cell was dead when it was one press away.
 *
 * `@radix-ui/react-context-menu` 2.3.7 opens on a 700ms long-press as well as
 * on a right-click, so an unconditional "Right-click here" names a gesture the
 * device does not have in front of a component it can open. This holds the
 * switch, because the failure is silent: both branches render, and the wrong
 * one is only wrong on hardware the suite does not run on.
 */

const cell = (state: "default") =>
  renderPanel(<>{contextMenuCell({ state, variant: {}, t: (key: string) => key })}</>);

test("a fine pointer is told to right-click", () => {
  setMediaQuery("(pointer: coarse)", false);
  const view = cell("default");
  assert.match(view.container.textContent ?? "", /right-click/);
  assert.doesNotMatch(view.container.textContent ?? "", /press-and-hold/);
  view.unmount();
});

test("a coarse pointer is told to press and hold", () => {
  setMediaQuery("(pointer: coarse)", true);
  const view = cell("default");
  assert.match(view.container.textContent ?? "", /press-and-hold/);
  assert.doesNotMatch(view.container.textContent ?? "", /right-click/);
  view.unmount();
  setMediaQuery("(pointer: coarse)", false);
});
