/**
 * The earlier four small behaviours, and the one comment item that changed code.
 * Each is a line or two of markup; what a DOM test can hold is which element
 * carries what, since jsdom runs no animation and lays nothing out. The
 * shimmer's direction and the segments' widths are measured in a browser.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { Alert } from "../../src/components/ui/alert.tsx";
import { buttonVariants } from "../../src/components/ui/button.tsx";
import { Rating } from "../../src/components/ui/rating.tsx";
import { Skeleton } from "../../src/components/ui/skeleton.tsx";
import { Spinner } from "../../src/components/ui/spinner.tsx";

test("a press shrinks the button only where motion is welcome", () => {
  assert.match(buttonVariants(), /(^| )motion-safe:active:scale-98( |$)/);
  assert.doesNotMatch(buttonVariants(), /(^| )active:scale/);
});

test("a spinner can draw its label, and is then named by it once", () => {
  renderPanel(<Spinner label="Loading results" showLabel />);
  const status = screen.getByRole("status");
  assert.equal(status.getAttribute("aria-label"), null);
  assert.equal(status.textContent, "Loading results");
  // Hidden, as before: named and not drawn.
  const { container: hidden } = renderPanel(<Spinner label="Loading results" />);
  assert.equal(
    hidden.querySelector("[role=status]")?.getAttribute("aria-label"),
    "Loading results",
  );
  assert.equal(hidden.querySelector("[role=status]")?.textContent, "");
});

test("a rating writes its value beside the stars, in the reader's digits, and not twice", () => {
  const { container } = renderPanel(<Rating defaultValue={4} readout aria-label="Score" />, {
    locale: "fa",
  });
  const reading = container.querySelector("span[aria-hidden='true'].tabular-nums");
  assert.equal(reading?.textContent, "۴ از ۵");
  // A face writes its own word under the row; the readout is not added to it.
  const { container: face } = renderPanel(
    <Rating shape="face" defaultValue={4} readout aria-label="Score" />,
  );
  assert.equal(face.querySelector("span[aria-hidden='true'].tabular-nums"), null);
});

test("a skeleton shimmers instead of pulsing, never both", () => {
  const { container } = renderPanel(<Skeleton animation="shimmer" />);
  const box = container.querySelector("span[aria-hidden='true']") as HTMLElement;
  assert.ok(box.classList.contains("skeleton-shimmer"));
  assert.ok(!box.classList.contains("animate-pulse"));
});

test("an alert holding a list draws it in a block, never inside a paragraph", () => {
  const { container } = renderPanel(
    <Alert
      variant="danger"
      title="Two fields"
      message={
        <ul>
          <li>Name</li>
          <li>Email</li>
        </ul>
      }
    />,
  );
  assert.equal(container.querySelector("p ul"), null);
  assert.ok(container.querySelector("div > ul"));
  assert.equal(container.querySelector("[role=alert], [role=status]"), null);
});
