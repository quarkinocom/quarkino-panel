import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent } from "@testing-library/react";
import * as React from "react";

import { Alert } from "../../src/components/ui/alert.tsx";
import { renderPanel } from "../support/render.tsx";

/**
 * The remedy is a button and the link is a link, and the difference matters
 * beyond styling: one navigates and one does something, and a screen reader
 * announces them as different kinds of thing.
 */

test("the remedy is a button, not a styled link", () => {
  let ran = 0;
  const view = renderPanel(
    <Alert
      variant="warning"
      title="Key expires soon"
      message="Rotate it before Friday."
      action={{ label: "Rotate", onSelect: () => (ran += 1) }}
    />,
  );
  const button = view.container.querySelector("button");
  assert.equal(button?.textContent, "Rotate");
  fireEvent.click(button!);
  assert.equal(ran, 1);
  view.unmount();
});

test("a link and a remedy sit together rather than replacing each other", () => {
  const view = renderPanel(
    <Alert
      variant="danger"
      title="Sync failed"
      message="The last three runs were refused."
      link={{ href: "/logs", text: "See the log" }}
      action={{ label: "Retry", onSelect: () => {} }}
    />,
  );
  assert.equal(view.container.querySelector("button")?.textContent, "Retry");
  assert.equal(view.container.querySelector("a")?.textContent, "See the log");
  view.unmount();
});

test("an alert with neither draws no affordance row at all", () => {
  const view = renderPanel(<Alert variant="info" title="Read only" message="Nothing to do." />);
  assert.equal(view.container.querySelector("button"), null);
  assert.equal(view.container.querySelector("a"), null);
  view.unmount();
});
