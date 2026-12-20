import assert from "node:assert/strict";
import test from "node:test";

/**
 * What the strip owes a reader, checked where jsdom can see it: the words, the
 * roles and the attributes.
 *
 * Geometry is not here — the grid's column count is a container query and jsdom
 * lays nothing out — and the arithmetic is not here either, because it left the
 * component into `summary-figure.ts` for exactly that reason. What is left is
 * the half that is about meaning: whether a bar exists at all, what it
 * announces, and whether the operator is told which set of records they are
 * looking at.
 */
import * as React from "react";
import { screen } from "@testing-library/react";

import { renderPanel, messages } from "../support/render.tsx";
import { SummaryStrip } from "../../src/components/ui/summary-strip.tsx";
import type { SummaryFigure } from "../../src/components/ui/summary-figure.ts";

const OPEN: SummaryFigure = { key: "open", label: "Open", value: 128 };

const SHARED: SummaryFigure = {
  key: "overdue",
  label: "Overdue",
  value: 25,
  tone: "danger",
  share: { of: 100, label: "in scope" },
};

function strip(props: Partial<React.ComponentProps<typeof SummaryStrip>> = {}) {
  return (
    <SummaryStrip
      label="Summary"
      scope="query"
      figures={[OPEN]}
      empty={<p>Nothing</p>}
      {...props}
    />
  );
}

/* ---- the scope, which the operator must never have to infer ----------- */

test("the strip says out loud that it follows the query", () => {
  renderPanel(strip({ scope: "query" }));
  assert.ok(screen.getByText(messages.en.summary["scope-query"]));
});

test("and says out loud when it does not", () => {
  // A summary endpoint that takes no query parameters at all sits on the other
  // side of this, so the sentence is the only thing telling an operator which
  // of the two they are reading.
  renderPanel(strip({ scope: "all" }));
  assert.ok(screen.getByText(messages.en.summary["scope-all"]));
});

test("the scope sentence is present in Persian too, and it is a different sentence", () => {
  renderPanel(strip({ scope: "all" }), { locale: "fa" });
  assert.ok(screen.getByText(messages.fa.summary["scope-all"]));
});

/* ---- the region ------------------------------------------------------- */

test("the strip is a named region rather than a run of loose cards", () => {
  renderPanel(strip({ label: "This list at a glance" }));
  assert.ok(screen.getByRole("region", { name: "This list at a glance" }));
});

/* ---- the meter, and the rule that it needs a denominator -------------- */

test("a figure with no share has no bar", () => {
  renderPanel(strip({ figures: [OPEN] }));
  assert.equal(screen.queryByRole("meter"), null);
});

test("a figure with a share has a meter bounded by the stated whole", () => {
  renderPanel(strip({ figures: [SHARED] }));
  const meter = screen.getByRole("meter");
  assert.equal(meter.getAttribute("aria-valuenow"), "25");
  assert.equal(meter.getAttribute("aria-valuemax"), "100");
  assert.equal(meter.getAttribute("aria-valuemin"), "0");
});

test("the meter announces the whole in words, not a bare digit", () => {
  renderPanel(strip({ figures: [SHARED] }));
  assert.equal(screen.getByRole("meter").getAttribute("aria-valuetext"), "25 of 100 in scope");
});

test("the meter is named by the figure it belongs to", () => {
  // Four unlabelled meters in one strip are four identical controls to anyone
  // reading it aloud.
  renderPanel(strip({ figures: [SHARED] }));
  assert.ok(screen.getByRole("meter", { name: "Overdue" }));
});

test("the denominator is printed as well as drawn", () => {
  renderPanel(strip({ figures: [SHARED] }));
  assert.ok(screen.getByText("of 100 in scope"));
});

test("a share whose whole is zero draws no bar at all", () => {
  renderPanel(strip({ figures: [{ ...SHARED, value: 0, share: { of: 0, label: "in scope" } }] }));
  assert.equal(screen.queryByRole("meter"), null);
});

/* ---- the three readings ------------------------------------------------ */

test("zero is drawn as a figure, because zero is a reading", () => {
  renderPanel(strip({ figures: [{ ...OPEN, value: 0 }] }));
  assert.ok(screen.getByText("0"));
});

test("an unresolved figure says it is unavailable rather than showing a bare dash", () => {
  renderPanel(strip({ figures: [{ ...OPEN, value: null }] }));
  assert.ok(screen.getByText(messages.en.summary["figure-unavailable"]));
});

test("a failed figure makes a different claim from an unavailable one", () => {
  // `AuditTimeline` had to draw this line once already: "there is no value" and
  // "we could not fetch the value" are different facts, and one em dash makes
  // them look identical.
  renderPanel(strip({ figures: [{ ...OPEN, error: true }] }));
  assert.ok(screen.getByText(messages.en.summary["figure-failed"]));
  assert.equal(screen.queryByText(messages.en.summary["figure-unavailable"]), null);
});

/* ---- the five states --------------------------------------------------- */

test("one failed figure puts the whole strip in partial, and it says so", () => {
  renderPanel(strip({ figures: [OPEN, { ...SHARED, error: true }] }));
  assert.ok(screen.getByText(messages.en.summary.partial));
  // Partial still shows what did resolve. A strip that hid the good figures
  // because one failed would be an aggregate verdict, which is the thing
  // `partial` exists to avoid.
  assert.ok(screen.getByText("Open"));
});

test("every figure resolved is not partial", () => {
  renderPanel(strip({ figures: [OPEN, SHARED] }));
  assert.equal(screen.queryByText(messages.en.summary.partial), null);
});

test("error is the request failing, and it offers the one retry the specs support", () => {
  let retried = 0;
  renderPanel(
    strip({ status: "error", errorMessage: "Upstream refused", onRetry: () => retried++ }),
  );
  assert.ok(screen.getByText("Upstream refused"));
  screen.getByRole("button", { name: messages.en.feedback.retry }).click();
  assert.equal(retried, 1);
});

test("empty is the caller's node, because a strip has no next action of its own", () => {
  renderPanel(strip({ status: "empty", empty: <p>No records match</p> }));
  assert.ok(screen.getByText("No records match"));
  assert.equal(screen.queryByText("Open"), null);
});

test("no figures at all is no strip, not an empty one", () => {
  // Not every list endpoint carries a list-level aggregate. So a fork puts
  // this beside every list and gets a strip only where the server sent one — absent rather than
  // empty, the rule the notification bell already follows.
  renderPanel(strip({ figures: [] }));
  assert.equal(screen.queryByRole("region", { name: "Summary" }), null);
  assert.equal(screen.queryByText(messages.en.summary["scope-query"]), null);
});

test("but a strip still loading holds its place with no figures yet", () => {
  renderPanel(strip({ figures: [], status: "loading" }));
  assert.ok(screen.getByRole("region", { name: "Summary" }));
});

test("loading carries aria-busy, so the wait is announced and not only drawn", () => {
  renderPanel(strip({ status: "loading" }));
  assert.equal(screen.getByRole("region", { name: "Summary" }).getAttribute("aria-busy"), "true");
});

/* ---- the units --------------------------------------------------------- */

test("money is drawn as money in the reader's locale", () => {
  renderPanel(strip({ figures: [{ key: "m", label: "Settled", value: 1200, currency: "USD" }] }));
  assert.ok(screen.getByText("$1,200.00"));
});

test("a span of time keeps the unit the server chose", () => {
  // The panel does not turn seconds into days: picking the unit is a decision
  // about the reading, and `analytics` gives those to the backend.
  renderPanel(strip({ figures: [{ key: "t", label: "Average", value: 6.4, unit: "day" }] }));
  assert.ok(screen.getByText("6.4 days"));
});

test("a byte count goes through the one formatter that owns them", () => {
  renderPanel(strip({ figures: [{ key: "b", label: "Held", value: 1024, unit: "bytes" }] }));
  assert.ok(screen.getByText("1 KB"));
});

test("a percentage is a ratio, the way NumberValue reads one", () => {
  renderPanel(strip({ figures: [{ key: "p", label: "Share", value: 0.42, unit: "percent" }] }));
  assert.ok(screen.getByText("42%"));
});
