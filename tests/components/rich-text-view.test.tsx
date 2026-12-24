import assert from "node:assert/strict";
import test from "node:test";

/**
 * A rich text is read in the direction it was written in: the page's. Inside a
 * holder that guesses from the first letter, a Persian text that opens on a
 * Latin word was drawn left to right, its list markers on the wrong side.
 */
import * as React from "react";
import { waitFor } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import RichTextView from "../../src/components/fields/RichTextView.tsx";

const HTML = "<h2>QA سرتیتر</h2><ul><li><p>یک</p></li></ul>";

test("a rich text takes the page's direction, not its first letter's", async () => {
  const view = renderPanel(
    <dd dir="auto">
      <RichTextView html={HTML} />
    </dd>,
    { locale: "fa" },
  );
  await waitFor(() => assert.ok(view.container.querySelector(".rich-text ul")));
  assert.equal(view.container.querySelector(".rich-text")!.getAttribute("dir"), "rtl");
});

test("an English reader's rich text is read left to right", async () => {
  const view = renderPanel(<RichTextView html={HTML} />, { locale: "en" });
  await waitFor(() => assert.ok(view.container.querySelector(".rich-text ul")));
  assert.equal(view.container.querySelector(".rich-text")!.getAttribute("dir"), "ltr");
});
