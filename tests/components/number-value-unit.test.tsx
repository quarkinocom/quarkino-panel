import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";

import { NumberValue } from "../../src/components/ui/number-value.tsx";
import { renderPanel } from "../support/render.tsx";

/**
 * `NumberValue` in a display unit: the unit's word comes from the
 * messages, the visible reading may be compact, and the exact figure is what a
 * screen reader hears.
 */
const NBSP = " ";

test("Toman in Persian: compact on screen, exact to a screen reader", () => {
  const view = renderPanel(<NumberValue value={12_450_000} unit="toman" />, { locale: "fa" });
  const shown = view.container.querySelector("[aria-hidden='true']")?.textContent;
  const exact = view.container.querySelector(".sr-only")?.textContent;
  assert.equal(shown, `۱۲٫۵${NBSP}میلیون${NBSP}تومان`);
  assert.equal(exact, `۱۲٬۴۵۰٬۰۰۰${NBSP}تومان`);
  view.unmount();
});

test("Toman in English takes the English word, after the figure", () => {
  const view = renderPanel(<NumberValue value={950} unit="toman" />);
  assert.equal(view.container.textContent, `950${NBSP}Toman`);
  view.unmount();
});
