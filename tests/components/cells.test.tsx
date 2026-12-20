/**
 * The cell presentations a page of records repeats.
 *
 * One file for the family, because what is being asserted is the same handful
 * of contracts across six components — the absence is *said*, the direction is
 * declared where a value can be reordered, and nothing here formats a number
 * on its own. Splitting that into six files would put each rule in a different
 * place and let the seventh component quietly not follow it.
 *
 * What is deliberately **not** here is anything geometric. jsdom lays nothing
 * out, so whether a cell truncates, whether a rail survives a long label and
 * whether an avatar stack overlaps are questions only a browser answers — they
 * are `e2e/catalogue.spec.ts`'s, and they were measured there.
 */
import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";
import { act } from "@testing-library/react";

import { messages, renderPanel } from "../support/render.tsx";
import { CopyableValue } from "../../src/components/ui/copyable-value.tsx";
import { FigureStack, assertFigureLimit } from "../../src/components/ui/figure-stack.tsx";
import { MissingValue } from "../../src/components/ui/missing-value.tsx";
import { OverflowGroup } from "../../src/components/ui/overflow-group.tsx";
import { RecordIdentity } from "../../src/components/ui/record-identity.tsx";
import { RelativeTime } from "../../src/components/ui/relative-time.tsx";
import { Sparkline } from "../../src/components/ui/sparkline.tsx";

const settle = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};

/* ---- MissingValue ------------------------------------------------------ */

test("an absent value is a dash for the eye and a word for the tree", async () => {
  // The whole component, and the reason it is one: a bare em dash is announced
  // as "em dash" or as nothing at all, neither of which is a fact about the
  // record. Every component below composes this rather than writing its own
  // pair of spans.
  const view = renderPanel(<MissingValue reason="Not recorded" />);
  await settle();

  const dash = view.container.querySelector('[aria-hidden="true"]');
  assert.equal(dash?.textContent, "—");
  assert.match(view.container.textContent ?? "", /Not recorded/);
  view.unmount();
});

/* ---- RelativeTime ------------------------------------------------------ */

const RECORDED = Date.UTC(2026, 7, 28, 9, 12);
const READ = Date.UTC(2026, 7, 31, 9, 12);

test("a moment reads as a distance and keeps the exact value on the element", async () => {
  const view = renderPanel(<RelativeTime value={RECORDED} now={READ} />);
  await settle();

  const time = view.container.querySelector("time");
  assert.match(time?.textContent ?? "", /3 days ago/);
  // Both readings survive: `dateTime` for a machine, `title` for a pointer.
  // "3 days ago" is not a thing anybody can quote back to support.
  assert.equal(time?.getAttribute("datetime"), new Date(RECORDED).toISOString());
  assert.ok((time?.getAttribute("title") ?? "").length > 0);
  view.unmount();
});

test("no moment is a stated absence rather than an empty cell", async () => {
  const view = renderPanel(<RelativeTime value={null} absent="Never closed" now={READ} />);
  await settle();

  assert.equal(view.container.querySelector("time"), null);
  assert.match(view.container.textContent ?? "", /Never closed/);
  view.unmount();
});

/**
 * The property this whole component was written for, proved from both sides.
 *
 * `formatRelativeTime` defaults its `now` to `Date.now()` evaluated during
 * render, and `"use client"` means *also* rendered on the server. For a value
 * seconds old the rounding grid is one second, so the server's HTML and the
 * browser's first render disagree on nearly every request — a hydration
 * mismatch with nothing wrong in the source. `AuditTimeline`,
 * `NotificationCentre` and `DashboardGrid` each did, until then measured two
 * of them failing hydration on every run of the visual gate and moved all
 * three onto this component — see `tests/gates/shared-clock.test.tsx`.
 *
 * A real `renderToString` rather than a mock, because the thing being asserted
 * *is* what React does with `getServerSnapshot`. The server has no clock, so it
 * renders the exact moment — which is true without one — and the browser
 * refines it.
 */
test("a server has no clock, so it renders the exact moment rather than guessing", async () => {
  const { renderToString } = await import("react-dom/server");
  const { LocaleProvider } = await import("../../src/i18n/LocaleProvider.tsx");

  // The app's own provider, not a hand-assembled one: a test that builds a
  // different stack from the app's is a test that will one day pass while the
  // app is broken, which is what `tests/support/render.tsx` exists to prevent.
  const html = renderToString(
    <LocaleProvider locale="en" messages={messages.en}>
      <RelativeTime value={RECORDED} />
    </LocaleProvider>,
  );

  // Asserted **positively**, and the first draft was not. `!/ago/` looked
  // right and passed with the defect deliberately put back, because
  // `Intl.RelativeTimeFormat` with `numeric: "auto"` says "last week" — no
  // "ago" in it anywhere. What the property actually is: with no clock, the
  // text on screen *is* the exact value, so it equals the title.
  const title = /title="([^"]+)"/.exec(html)?.[1];
  const shown = />([^<]*)<\/time>/.exec(html)?.[1];
  assert.ok(title, `no exact value on the element: ${html}`);
  assert.equal(shown, title, `the server computed a distance it cannot know: ${html}`);
});

test("the reading is the locale's, digits included", async () => {
  const view = renderPanel(<RelativeTime value={RECORDED} now={READ} />, { locale: "fa" });
  await settle();

  const text = view.container.querySelector("time")?.textContent ?? "";
  // Not an assertion about Persian phrasing — an assertion that nothing here
  // formatted a date by hand. `Intl` is the only thing that produces this.
  assert.ok(/[۰-۹]/.test(text), `expected Persian digits, got ${text}`);
  view.unmount();
});

/* ---- RecordIdentity ---------------------------------------------------- */

test("an identity with no media reserves nothing for it", async () => {
  // The decision the entry records: a column of empty squares on the half of
  // the records with no picture is worse than a ragged column.
  const withMedia = renderPanel(
    <RecordIdentity media={<span data-testid="media" />} primary="Ada Lovelace" />,
  );
  await settle();
  const before = withMedia.container.querySelectorAll("span").length;
  withMedia.unmount();

  const without = renderPanel(<RecordIdentity primary="Ada Lovelace" />);
  await settle();
  assert.equal(without.container.querySelector('[data-testid="media"]'), null);
  assert.ok(
    without.container.querySelectorAll("span").length < before,
    "an identity with no media still rendered the slot",
  );
  without.unmount();
});

test("both identity lines declare their own direction", async () => {
  // `dir="auto"` and not the panel's: these are values from a server, and a
  // Persian panel lists English records constantly. Without it a Latin name
  // inside a right-to-left row truncates from the wrong end and loses the
  // half that distinguishes one record from another.
  const view = renderPanel(
    <RecordIdentity primary="specification.pdf" secondary="ada@example.org" />,
    { locale: "fa" },
  );
  await settle();

  const auto = view.container.querySelectorAll('[dir="auto"]');
  assert.equal(auto.length, 2);
  view.unmount();
});

/* ---- FigureStack ------------------------------------------------------- */

test("figures are terms and values, not a row of loose strings", async () => {
  const view = renderPanel(
    <FigureStack
      figures={[
        { label: "Net", value: "12" },
        { label: "Tax", value: "2" },
      ]}
    />,
  );
  await settle();

  assert.equal(view.container.querySelectorAll("dt").length, 2);
  assert.equal(view.container.querySelectorAll("dd").length, 2);
  view.unmount();
});

test("a fourth figure is refused, and the message says what to do instead", () => {
  // Development throws and production warns — `assertSeriesLimit` struck the
  // same bargain for a seventh chart series. A cell going blank in front of an
  // operator because the data grew a field is worse than a cell one figure too
  // dense, so production is told rather than broken.
  assert.doesNotThrow(() => assertFigureLimit(3));
  assert.throws(() => assertFigureLimit(4), /column of its own|record's page/);
});

test("a figure with no value carries the absence rather than a blank", async () => {
  const view = renderPanel(
    <FigureStack
      figures={[
        { label: "Net", value: <MissingValue reason="Not recorded" /> },
        { label: "Tax", value: "0" },
      ]}
    />,
  );
  await settle();

  // Zero and absent are both on screen and they do not read alike, which is
  // the distinction `component-standards` insists on and the one this cell
  // exists to make possible.
  assert.match(view.container.textContent ?? "", /Not recorded/);
  assert.match(view.container.textContent ?? "", /0/);
  view.unmount();
});

/* ---- CopyableValue ----------------------------------------------------- */

test("a code is isolated from the row around it and never takes the locale's digits", async () => {
  const view = renderPanel(
    <CopyableValue value="TRK-8F2C41AB" copyLabel="Copy" copiedLabel="Copied" />,
    { locale: "fa" },
  );
  await settle();

  const value = view.container.querySelector('[dir="ltr"]');
  assert.equal(value?.textContent, "TRK-8F2C41AB");
  // `font-mono` says machine and `tabular-nums` lines a column of them up;
  // both come from `identifierProps()` rather than from a class written here.
  assert.match(value?.className ?? "", /font-mono/);
  assert.match(value?.className ?? "", /tabular-nums/);
  view.unmount();
});

test("no value means no copy control", async () => {
  // A copy button beside nothing reports success at putting an empty string on
  // the clipboard, which is the failure `CopyButton` was written to end.
  const view = renderPanel(
    <CopyableValue value={null} absent="Not issued" copyLabel="Copy" copiedLabel="Copied" />,
  );
  await settle();

  assert.equal(view.container.querySelector("button"), null);
  assert.match(view.container.textContent ?? "", /Not issued/);
  view.unmount();
});

/* ---- OverflowGroup ----------------------------------------------------- */

const PEOPLE = ["A", "B", "C", "D", "E", "F"].map((label) => ({ label }));

test("what fits is drawn and the rest is a control, not a caption", async () => {
  // The acceptance criterion this file exists for: the +N has to be reachable
  // by keyboard and announced, not merely drawn.
  const view = renderPanel(<OverflowGroup items={PEOPLE} absent="None" />);
  await settle();

  assert.equal(view.container.querySelectorAll("li").length, 3);
  const more = view.container.querySelector("button");
  assert.ok(more, "the remainder was drawn with no control to reach it");
  assert.match(more?.getAttribute("aria-label") ?? "", /3/);
  view.unmount();
});

test("a remainder of exactly one is drawn rather than counted", async () => {
  // "+1" beside three chips takes the same room as the fourth chip and says
  // less.
  const view = renderPanel(<OverflowGroup items={PEOPLE.slice(0, 4)} absent="None" />);
  await settle();

  assert.equal(view.container.querySelectorAll("li").length, 4);
  assert.equal(view.container.querySelector("button"), null);
  view.unmount();
});

test("an empty set is a stated absence, in either presentation", async () => {
  for (const item of ["tag", "avatar"] as const) {
    const view = renderPanel(<OverflowGroup item={item} items={[]} absent="Nobody assigned" />);
    await settle();
    assert.match(view.container.textContent ?? "", /Nobody assigned/);
    assert.equal(view.container.querySelector("li"), null);
    view.unmount();
  }
});

test("the count is isolated, so the sign does not change sides with the language", async () => {
  // Measured on the page before it was written: `+` is bidi-neutral and a
  // Persian digit is a European number, so inside a right-to-left row the
  // algorithm resolves the sign to the paragraph and renders the authored
  // `+{count}` as `۳+`. The isolation is what keeps the authored form.
  const view = renderPanel(<OverflowGroup items={PEOPLE} absent="None" />, { locale: "fa" });
  await settle();

  const count = view.container.querySelector('button [dir="auto"]');
  assert.ok(count, "the count was not isolated from the row's direction");
  view.unmount();
});

/* ---- Sparkline --------------------------------------------------------- */

test("a trend carries the reading a picture cannot give a screen reader", async () => {
  const view = renderPanel(<Sparkline label="Weekly volume" points={[42, 51, 72]} />);
  await settle();

  const svg = view.container.querySelector("svg");
  assert.equal(svg?.getAttribute("aria-hidden"), "true");
  const caption = view.container.querySelector("figcaption");
  // The first and last values in words. It is also what makes the vertical
  // scale honest: the line starts at the series minimum rather than at zero,
  // and a reader who is given the real numbers cannot misread the picture as
  // a magnitude it never claimed.
  assert.match(caption?.textContent ?? "", /Weekly volume/);
  assert.match(caption?.textContent ?? "", /42/);
  assert.match(caption?.textContent ?? "", /72/);
  view.unmount();
});

test("a series with nothing in it says so instead of drawing an empty box", async () => {
  const view = renderPanel(<Sparkline label="Weekly volume" points={[]} />);
  await settle();

  assert.equal(view.container.querySelector("svg"), null);
  assert.match(view.container.textContent ?? "", /No data/);
  view.unmount();
});

test("a trend never reaches for the chart library", async () => {
  // The whole reason this component exists rather than `ChartCanvas` with
  // `kind="sparkline"`: ApexCharts is 149.8 KB gzipped in a chunk no route's
  // initial HTML asks for, and a list route with a trend column would pay it
  // for every page and then run one chart instance per row. A `<polyline>` and
  // a `<circle>` is the whole drawing, and this is what stops somebody
  // "simplifying" it back onto the library.
  const source = await import("node:fs/promises").then((fs) =>
    fs.readFile(new URL("../../src/components/ui/sparkline.tsx", import.meta.url), "utf8"),
  );
  // The *specifiers*, not the prose. The component's own doc comment names
  // both alternatives, and a rule that read the whole file would fail on the
  // paragraph explaining why it does not use them — the same false positive
  // `check-hardcoded-strings` shipped when it read its own doc comment.
  const specifiers = [...source.matchAll(/\bfrom\s+"([^"]+)"/g)].map((match) => match[1]);
  const chart = specifiers.filter((name) => /apexcharts|chart-canvas/i.test(name));
  assert.deepEqual(chart, [], `Sparkline imports ${chart.join(", ")}`);
});
