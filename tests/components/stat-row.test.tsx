import assert from "node:assert/strict";
import test from "node:test";

/**
 * `StatRow`: the layout rules are flex classes, so what is proved here is that
 * they are on every card, and that the figure size is one choice for the row.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { StatRow } from "../../src/components/ui/stat-row.tsx";
import { statRowSize } from "../../src/components/ui/stat-row-size.ts";

const item = (id: string, value: number | null, extra = {}) => ({
  id,
  label: id,
  value,
  ...extra,
});

test("every card asks for 150px, grows into the line and wraps", () => {
  const { container } = renderPanel(<StatRow items={[item("a", 1), item("b", 2), item("c", 3)]} />);
  const row = container.firstElementChild?.firstElementChild;
  assert.ok(row?.classList.contains("flex-wrap"));
  const cards = [...(row?.children ?? [])];
  assert.equal(cards.length, 3);
  for (const card of cards) {
    // `grow` is what gives the odd last card the whole line.
    for (const name of ["min-w-37.5", "basis-37.5", "grow"]) {
      assert.ok(card.classList.contains(name), `a card lacks ${name}`);
    }
  }
});

test("one figure size for the row, set by the longest figure", () => {
  assert.equal(statRowSize([{ value: 12 }, { value: 40 }]), "base");
  assert.equal(statRowSize([{ value: 12 }, { value: 12_345_678 }]), "compact");
  // Money is minor units: seven digits is under a hundred thousand dollars.
  assert.equal(statRowSize([{ value: 1_234_567, currency: "USD" }]), "base");
  assert.equal(statRowSize([{ value: 987_654_321, currency: "USD" }]), "compact");
  assert.equal(statRowSize([{ value: null }, { value: 0.5, percent: true }]), "base");

  const { container } = renderPanel(<StatRow items={[item("a", 12), item("b", 99_999_999)]} />);
  const sizes = [
    ...container.querySelectorAll("[class*='text-theme-xl'], [class*='text-title-sm']"),
  ].map((el) => (el.className.includes("text-theme-xl") ? "compact" : "base"));
  assert.ok(sizes.length >= 2);
  assert.equal(new Set(sizes).size, 1, "the cards are in different sizes");
  assert.equal(sizes[0], "compact");
});

test("loading marks every card busy", () => {
  const { container } = renderPanel(<StatRow items={[item("a", 1), item("b", 2)]} loading />);
  assert.equal(container.querySelectorAll('[aria-busy="true"]').length, 2);
});
