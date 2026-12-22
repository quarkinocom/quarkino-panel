import assert from "node:assert/strict";
import test from "node:test";

/**
 * Window frames keep the order they were opened in; stacking is `Z_SLOTS`'
 *.
 *
 * The frames used to render in stacking order, so raising one moved its node
 * to the end of the list — and a pointer press raises, and a browser fires no
 * `click` on a node that moved under the pointer. The e2e half clicks through
 * it; this half holds the order itself, and that F6 still cycles the way it
 * did, by what is on top rather than by what is first in the document.
 */
import * as React from "react";
import { act, fireEvent, waitFor } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { WindowProvider, useWindowManager } from "../../src/components/ui/window.tsx";

const TITLES = ["Alpha", "Beta", "Gamma"];

function Opener() {
  const windows = useWindowManager();
  return (
    <button
      type="button"
      onClick={() =>
        TITLES.forEach((title) =>
          windows.open({ id: title.toLowerCase(), title, content: <p>{title}</p> }),
        )
      }
    >
      open
    </button>
  );
}

/** The desktop layer's frames, in document order. The phone layer is its own. */
function frames(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(".lg\\:block > section[role=dialog]")];
}
const names = () => frames().map((frame) => frame.getAttribute("aria-label"));
const focused = () =>
  frames()
    .filter((frame) => frame.className.includes("ring-primary"))
    .map((frame) => frame.getAttribute("aria-label"));
const offsetOf = (name: string) =>
  frames()
    .find((frame) => frame.getAttribute("aria-label") === name)!
    .style.zIndex.match(/\+ (\d+)\)$/)?.[1];

test("raising a window leaves every frame where it was; its z-index is what moves", async () => {
  const { getByRole } = renderPanel(
    <WindowProvider>
      <Opener />
    </WindowProvider>,
  );
  fireEvent.click(getByRole("button", { name: "open" }));
  // The frames are loaded with the first window, so they are waited for.
  await waitFor(() => assert.deepEqual(names(), TITLES));
  assert.deepEqual(focused(), ["Gamma"]);

  const alpha = frames()[0]!;
  act(() => {
    fireEvent.pointerDown(alpha);
  });

  // The same node, in the same place: the press did not move it.
  assert.equal(frames()[0], alpha);
  assert.deepEqual(names(), TITLES);
  assert.deepEqual(focused(), ["Alpha"]);
  assert.equal(offsetOf("Alpha"), "2", "the raised window is not on top");
  assert.equal(offsetOf("Beta"), "0");
  assert.equal(offsetOf("Gamma"), "1");

  // F6 is the store's (`cycleFocus`, which raises as it lands), untouched by
  // the frames' order: the same three stops it made before this change, and
  // not one frame moved while it made them.
  for (const [shiftKey, expected] of [
    [false, "Beta"],
    [false, "Gamma"],
    [true, "Beta"],
  ] as const) {
    act(() => {
      fireEvent.keyDown(document, { key: "F6", shiftKey });
    });
    assert.deepEqual(focused(), [expected]);
  }
  assert.deepEqual(names(), TITLES, "cycling moved a frame");
});
