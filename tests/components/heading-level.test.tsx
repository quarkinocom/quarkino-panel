import assert from "node:assert/strict";
import test from "node:test";

/**
 * A titled component's heading is at the level where it sits.
 *
 * `Alert` wrote an `<h4>` wherever it was, `DashboardGrid` an `<h2>`, and
 * `EmptyState` and `ErrorState` drew their title as a `<p>`. Each case below is
 * one of those, placed somewhere the old answer was wrong.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { Alert } from "../../src/components/ui/alert.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "../../src/components/ui/card.tsx";
import { EmptyState } from "../../src/components/ui/empty-state.tsx";
import { ErrorState } from "../../src/components/ui/error-state.tsx";
import { clampHeadingLevel, HeadingLevelProvider } from "../../src/components/ui/heading-level.ts";

const tagOf = (container: HTMLElement, text: string) =>
  [...container.querySelectorAll("h1, h2, h3, h4, h5, h6, p")]
    .find((node) => node.textContent?.trim() === text)
    ?.tagName.toLowerCase();

test("with nothing above it, a title is an h2 — directly under the page's h1", () => {
  const view = renderPanel(
    <>
      <Alert variant="info" title="Heads up" message="Detail." />
      <EmptyState title="No records yet" action={null} />
      <ErrorState kind="not-found" title="Not here" />
    </>,
  );
  assert.equal(tagOf(view.container, "Heads up"), "h2");
  // The two that were paragraphs are headings, so heading navigation finds them.
  assert.equal(tagOf(view.container, "No records yet"), "h2");
  assert.equal(tagOf(view.container, "Not here"), "h2");
  view.unmount();
});

test("inside a card's body, one level under the card's own title", () => {
  const view = renderPanel(
    <HeadingLevelProvider level={3}>
      <Card>
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState title="Nothing yet" action={null} />
          <Alert variant="warning" title="Stale" message="Detail." />
        </CardContent>
      </Card>
    </HeadingLevelProvider>,
  );
  assert.equal(tagOf(view.container, "Recent activity"), "h3");
  assert.equal(tagOf(view.container, "Nothing yet"), "h4");
  // Alert's old `<h4>` happened to be right here, and only here.
  assert.equal(tagOf(view.container, "Stale"), "h4");
  view.unmount();
});

test("a level prop wins over where it sits", () => {
  const view = renderPanel(
    <HeadingLevelProvider level={4}>
      <ErrorState kind="error" title="The page failed" level={1} />
    </HeadingLevelProvider>,
  );
  assert.equal(tagOf(view.container, "The page failed"), "h1");
  view.unmount();
});

test("a level is always one HTML has", () => {
  assert.equal(clampHeadingLevel(0), 1);
  assert.equal(clampHeadingLevel(Number.NaN), 1);
  assert.equal(clampHeadingLevel(3.4), 3);
  assert.equal(clampHeadingLevel(9), 6);
});

test("nesting deeper than h6 stays h6", () => {
  const view = renderPanel(
    <HeadingLevelProvider level={6}>
      <HeadingLevelProvider level="nested">
        <Alert variant="info" title="Deep" message="Detail." />
      </HeadingLevelProvider>
    </HeadingLevelProvider>,
  );
  assert.equal(tagOf(view.container, "Deep"), "h6");
  view.unmount();
});
