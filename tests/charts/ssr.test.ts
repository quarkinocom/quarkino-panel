/**
 * Every chart, rendered where there is no browser.
 *
 * `"use client"` means *also* rendered on the server, not instead of it — and
 * `ChartCanvas` is the component in this repo most likely to forget that,
 * because almost everything it does is reach outside React for something only
 * a browser has: computed token values, the theme class, a media query.
 *
 * It did forget. One line read `document.documentElement.classList` directly
 * while every other DOM read in the file went through something with a server
 * answer, and `/catalog/ChartCanvas` was a 500 in dev and an error boundary in
 * production for it. No gate saw it: `npm run build` compiles the file without
 * running it, the DOM suite gives every test a `document`, and the a11y sweep
 * runs against the production build, where React recovers by rendering on the
 * client — so the page it swept was a page that had already thrown.
 *
 * This is a `.test.ts` on purpose. The extension is what keeps a DOM out of
 * the process, which is the whole assertion — the same reason
 * `tests/html/sanitize.test.ts` is one. JSX would make it a `.tsx` and hand it
 * exactly the `document` it is supposed to prove it does not need, so the tree
 * is built with `createElement` instead.
 */
import test from "node:test";
import assert from "node:assert/strict";
import * as React from "react";
import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";

import { ChartCanvas } from "../../src/components/ui/chart-canvas.tsx";
import en from "../../messages/en.json" with { type: "json" };

/**
 * The provider, narrowed so `children` may be positional.
 *
 * `next-intl` declares `children` as a *required prop*, which puts `tsc` and
 * `eslint` on opposite sides: passing it in the props object is the only
 * overload `tsc` accepts, and `react/no-children-prop` rejects exactly that.
 * Narrowing the component's type to one whose `children` is optional satisfies
 * both without suppressing either — the cast removes a requirement rather than
 * inventing a shape, and `createElement`'s third argument supplies it.
 */
const Intl = NextIntlClientProvider as React.FC<{
  locale: string;
  messages: typeof en;
  timeZone: string;
  children?: React.ReactNode;
}>;

const INTL = { locale: "en", messages: en, timeZone: "UTC" } as const;

function renderOnServer(props: React.ComponentProps<typeof ChartCanvas>): string {
  return renderToString(React.createElement(Intl, INTL, React.createElement(ChartCanvas, props)));
}

const BASE = {
  kind: "line",
  title: "Requests",
  series: [{ name: "Requests", data: [1, 2, 3] }],
  categories: ["Jan", "Feb", "Mar"],
} as const;

test("there is no document here, which is the point", () => {
  assert.equal(
    typeof document,
    "undefined",
    "this suite must run without a DOM, or it proves nothing about the server",
  );
});

for (const kind of ["line", "area", "bar", "sparkline"] as const) {
  test(`a ${kind} chart renders on the server`, () => {
    const html = renderOnServer({ ...BASE, kind });
    assert.ok(html.length > 0, `${kind} rendered nothing`);
  });
}

test("the states render on the server too", () => {
  // `empty` and `loading` take different branches, and a chart's empty state is
  // the one a screen shows most often before any data has arrived.
  assert.ok(renderOnServer({ ...BASE, empty: true }).includes("No data for this period."));
  assert.ok(renderOnServer({ ...BASE, loading: true }).length > 0);
});

test("a toned series does not resolve a colour it cannot have", () => {
  // The server has no computed styles, so `resolveToken` returns "" — the
  // assertion is that asking for one is survivable, not that it answers.
  const html = renderOnServer({
    ...BASE,
    series: [
      { name: "Failed", data: [1, 2, 3], tone: "danger" },
      { name: "Other", data: [3, 2, 1] },
    ],
  });
  assert.ok(html.length > 0);
});
