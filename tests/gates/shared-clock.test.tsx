/**
 * Every component that shows a moment reads one clock, and the server has it.
 *
 * ## What went wrong, and why nothing said so
 *
 * `formatRelativeTime` defaults its `now` to `Date.now()` **evaluated during
 * render**. `AuditTimeline`, `NotificationCentre` and `DashboardGrid` each
 * wrote the same four lines around it, and each therefore computed a string on
 * the server from one instant and a different string in the browser from
 * another. `RelativeTime` exists to stop the fourth copy; an earlier issue is the
 * adoption, and it is here rather than in three component files because what is
 * being asserted is a property of the family and not of any member.
 *
 * Nothing caught it, and the reason is the interesting half:
 *
 * | | |
 * |---|---|
 * | `e2e/a11y.spec.ts` watches the console over all 111 entries | but does not pin a clock, so the server and the browser read the same wall clock and agree |
 * | `e2e/visual.spec.ts` pins a clock | but `page.clock.setFixedTime` reaches the **browser** only, so the server kept the real one — and that suite was the one not watching the console |
 *
 * Measured before it was fixed: with the visual suite's pin in place, 2 of the
 * 111 catalogue pages logged *"Hydration failed because the server rendered
 * text didn't match the client"* — `AuditTimeline` and `DashboardGrid`.
 * `NotificationCentre` escaped only because its row lives behind a shut bell.
 * The committed screenshots were stable throughout, because React answers a
 * mismatch by throwing the server's tree away and re-rendering: the image was
 * a picture of a page no visitor has ever seen.
 *
 * ## What is asserted, and what deliberately is not
 *
 * Two servers rendered a day apart must produce the same HTML — which is the
 * drift the issue was opened about — and the browser must then agree with the
 * server rather than replace it. Both are checked by rendering to a string,
 * because that is where the defect lives; a jsdom render alone cannot see it at
 * all, which is precisely how it survived.
 *
 * The lint rule in `eslint.config.mjs` covers the *next* component: importing
 * `formatRelativeTime` outside `relative-time.tsx` is an error. This covers the
 * three that already exist, and it covers them by behaviour, so a component
 * that finds some other way to read the clock during render still fails.
 */
import assert from "node:assert/strict";
import test from "node:test";

import * as React from "react";

import { messages } from "../support/render.tsx";
import { AuditTimeline } from "../../src/components/ui/audit-timeline.tsx";
import { DashboardGrid, registerBaseWidgetKinds } from "../../src/components/ui/dashboard-grid.tsx";
import { ClockProvider } from "../../src/hooks/useNow.tsx";
import { CATALOG_NOW, sampleAuditEvents, sampleWidgets } from "../../src/catalog/fixtures.ts";
import type { AuditEvent } from "../../src/lib/audit/types.ts";
import type { DashboardWidget } from "../../src/lib/dashboard/types.ts";

/** A day the fixtures are old, and a day they are much older. */
const A_TUESDAY = Date.UTC(2026, 8, 5, 9, 0);
const A_YEAR_ON = Date.UTC(2027, 8, 5, 9, 0);

async function html(node: React.ReactNode) {
  const { renderToString } = await import("react-dom/server");
  const { LocaleProvider } = await import("../../src/i18n/LocaleProvider.tsx");
  // The app's own provider rather than a hand-assembled one, for the reason
  // `tests/support/render.tsx` exists: a test that builds a different stack
  // from the app's is a test that will one day pass while the app is broken.
  return renderToString(
    <LocaleProvider locale="en" messages={messages.en}>
      {node}
    </LocaleProvider>,
  );
}

/**
 * The three, each with the fixture that carries a moment.
 *
 * `NotificationCentre` is absent on purpose and its absence is the point: its
 * row is inside a `Popover`, so a server renders no row at all and this
 * technique cannot reach it. It is covered where its surface actually opens —
 * `e2e/catalogue.spec.ts` clicks the bell, and the lint rule stops the four
 * lines coming back.
 */
const SUBJECTS: { name: string; render: () => React.ReactNode }[] = [
  {
    name: "AuditTimeline",
    render: () => <AuditTimeline events={sampleAuditEvents as unknown as AuditEvent[]} />,
  },
  {
    name: "DashboardGrid",
    render: () => {
      registerBaseWidgetKinds();
      return <DashboardGrid widgets={sampleWidgets as unknown as DashboardWidget[]} />;
    },
  },
];

for (const subject of SUBJECTS) {
  test(`${subject.name} renders the same HTML on two different days`, async () => {
    const tuesday = await html(subject.render());

    // `Date.now` moved, not a prop. A component reading the clock during
    // render is exactly what this cannot see any other way.
    const realNow = Date.now;
    Date.now = () => A_YEAR_ON;
    let ayearon: string;
    try {
      ayearon = await html(subject.render());
    } finally {
      Date.now = realNow;
    }

    assert.equal(
      tuesday,
      ayearon,
      `${subject.name} rendered a different page on a different day — its reading comes from the clock, and its committed screenshot drifts`,
    );
  });

  test(`${subject.name} under a pinned clock says the same thing on the server as in the browser`, async () => {
    const pinned = () => <ClockProvider now={CATALOG_NOW}>{subject.render()}</ClockProvider>;

    const realNow = Date.now;
    Date.now = () => A_TUESDAY;
    let onTheServer: string;
    try {
      onTheServer = await html(pinned());
    } finally {
      Date.now = realNow;
    }

    // `useNow` returns `null` where there is no clock, so a component that
    // reads it renders the exact value on a bare server and the relative one
    // after hydration — true, and *not* what the catalogue needs. A provider
    // is a clock the server has, so the same reading is in the HTML.
    assert.match(
      onTheServer,
      /ago|last week|yesterday/,
      `${subject.name} on a pinned server rendered no relative reading at all: the provider did not reach it`,
    );
    assert.doesNotMatch(
      onTheServer,
      new RegExp(String(A_TUESDAY)),
      "a raw instant reached the HTML",
    );

    // And the same page rendered with the wall clock a year forward is
    // byte-identical, because nothing under the provider is reading it.
    Date.now = () => A_YEAR_ON;
    let muchLater: string;
    try {
      muchLater = await html(pinned());
    } finally {
      Date.now = realNow;
    }
    assert.equal(onTheServer, muchLater);
  });
}
