import assert from "node:assert/strict";
import test from "node:test";

/**
 * A Latin title in a Persian row. With `dir="auto"` on the line itself, "VAT 22%"
 * became a left-to-right block whose `start` is its left, and it sat against the
 * wrong edge of its cell. The line keeps the row's side; only its words are
 * isolated.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { Cell } from "../../src/lib/pages/cells.tsx";

test("a Latin title and subtitle keep the row's side and isolate their own words", () => {
  const view = renderPanel(
    <div dir="rtl">
      <Cell kind="title" value={{ title: "VAT 22%", subtitle: "Standard · EU" }} />
    </div>,
    { locale: "fa" },
  );
  for (const words of ["VAT 22%", "Standard · EU"]) {
    const isolated = view.getByText(words);
    assert.equal(isolated.tagName, "BDI", `${words} is not isolated`);
    const line = isolated.parentElement!;
    assert.ok(line.classList.contains("text-start"), `${words}'s line is not start-aligned`);
    assert.equal(line.getAttribute("dir"), null, `${words}'s line takes its own direction`);
  }
  view.unmount();
});

test("in a box that guesses its direction, a Persian line that opens on Latin is not turned", () => {
  const view = renderPanel(
    <div dir="auto">
      <Cell kind="title" value={{ title: "پذیرش", subtitle: "SVG: تا ۱۵ مگابایت" }} />
    </div>,
    { locale: "fa" },
  );
  const line = view.getByText(/تا ۱۵ مگابایت/);
  assert.equal(line.closest("[dir]")!.getAttribute("dir"), "rtl");
  view.unmount();
});
