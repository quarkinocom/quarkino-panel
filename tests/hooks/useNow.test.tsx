import assert from "node:assert/strict";
import test from "node:test";

/**
 * The shared clock, and the two properties that are the whole reason it exists.
 *
 * **It has no answer on the server**, so nothing derived from it can be
 * computed one way in the HTML and another way on hydration — which is what
 * `formatRelativeTime`'s default `now` does, and what `AuditTimeline`,
 * `NotificationCentre` and `DashboardGrid` each did until then. And
 * **`getSnapshot` returns a cached value**,
 * because `useSyncExternalStore` calls it more than once per render and throws
 * when two calls disagree: `() => Date.now()` there is a crash, not a slightly
 * wrong clock.
 *
 * Both are asserted through the hook's own module rather than through a
 * component, because the failure they prevent is invisible in a rendered tree
 * — the first shows up as a mismatch warning in a browser and the second as an
 * infinite loop.
 */
import * as React from "react";
import { act } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { ClockProvider, CLOCK_INTERVAL_MS, useNow } from "../../src/hooks/useNow.tsx";
import { RelativeTime } from "../../src/components/ui/relative-time.tsx";

function Reading() {
  const now = useNow();
  return <span data-testid="now">{now === null ? "no clock" : String(now)}</span>;
}

test("a reader in the browser gets a real instant", () => {
  const before = Date.now();
  const view = renderPanel(<Reading />);
  const after = Date.now();
  const text = view.getByTestId("now").textContent ?? "";

  assert.notEqual(text, "no clock");
  const reading = Number(text);
  assert.ok(Number.isFinite(reading), `not an instant: ${text}`);
  // Read during the render, so between the two instants either side of it. A
  // store that captured its value at module load would pass an "is it a
  // number" check and come out before `before`. This was "within a second of
  // `before`", and a cold render under coverage on CI took 1,168ms, so a
  // correct reading failed it.
  assert.ok(
    reading >= before && reading <= after,
    `${reading} is not between ${before} and ${after}`,
  );
  view.unmount();
});

test("every reader on the page shares one instant", () => {
  // The point of a store rather than an effect per component: a hundred rows
  // is a hundred timers otherwise, and a hundred timers is a hundred slightly
  // different readings of the same moment.
  const view = renderPanel(
    <>
      <Reading />
      <Reading />
      <Reading />
    </>,
  );
  const readings = view.getAllByTestId("now").map((node) => node.textContent);
  assert.equal(new Set(readings).size, 1, `three readers disagreed: ${readings.join(", ")}`);
  view.unmount();
});

test("the snapshot is stable within a render, which is what React requires of it", () => {
  // `useSyncExternalStore` calls `getSnapshot` more than once per render and
  // compares the results; a function returning `Date.now()` gives it two
  // different answers and React responds with "The result of getSnapshot
  // should be cached to avoid an infinite loop" — a thrown error, not a
  // slightly wrong clock. So **rendering at all is the assertion**, and
  // counting renders to say the same thing would be a mutation during render,
  // which this repo's lint refuses for the reason the rule exists.
  const view = renderPanel(<Reading />);
  assert.equal(view.getAllByTestId("now").length, 1);
  view.unmount();
});

test("the clock advances, because a panel is open all day", async (t) => {
  // Mocked rather than waited out: the real interval is thirty seconds, and a
  // suite that spends thirty seconds proving a `setInterval` fires is a suite
  // people stop running.
  t.mock.timers.enable({ apis: ["setInterval", "Date"] });

  const view = renderPanel(<Reading />);
  const first = view.getByTestId("now").textContent;

  await act(async () => {
    t.mock.timers.tick(CLOCK_INTERVAL_MS + 1);
  });

  assert.notEqual(
    view.getByTestId("now").textContent,
    first,
    "a timestamp computed at page load still says the same thing an hour later",
  );
  view.unmount();
});

test("the interval is a real one and not a per-second re-render", () => {
  // Thirty seconds: the shortest thing anything reads off this is a relative
  // time and its first boundary is a minute. A one-second tick would re-render
  // every timestamp on the page sixty times an hour to change nothing.
  assert.ok(CLOCK_INTERVAL_MS >= 10_000, `${CLOCK_INTERVAL_MS}ms is a per-second clock`);
  assert.ok(CLOCK_INTERVAL_MS <= 60_000, `${CLOCK_INTERVAL_MS}ms leaves "just now" on screen`);
});

/**
 * The pin, and the half of it a Playwright clock cannot reach.
 *
 * `e2e/visual.spec.ts` fixes `Date` in the **browser**, and the pages it
 * photographs are rendered by Next on the server first — so a component that
 * reads the clock during render put one string in the HTML and another on
 * hydration, every run, for as long as that file has existed. The baseline held
 * still only because React discards a tree it cannot hydrate.
 *
 * A provider is a clock the server has too, which is what the second test here
 * is about and why it is the one that matters. The rest is scoping.
 */
const PINNED = Date.UTC(2026, 7, 31, 12, 0);

test("a pinned instant is what a reader under it gets, not the clock", () => {
  const view = renderPanel(
    <ClockProvider now={PINNED}>
      <Reading />
    </ClockProvider>,
  );

  assert.equal(view.getByTestId("now").textContent, String(PINNED));
  view.unmount();
});

test("a pinned instant is one the server has, which is the whole point of pinning it", async () => {
  const { renderToString } = await import("react-dom/server");

  // Unpinned, a server has no clock and says so — the property `useNow` was
  // written for. Pinned, both sides read the same number out of the same
  // provider, so there is nothing left to disagree about.
  const unpinned = renderToString(<Reading />);
  const pinned = renderToString(
    <ClockProvider now={PINNED}>
      <Reading />
    </ClockProvider>,
  );

  assert.match(unpinned, /no clock/);
  assert.match(pinned, new RegExp(String(PINNED)));
});

test("the pin stops at the provider, and does not stop the clock outside it", () => {
  const before = Date.now();
  const view = renderPanel(
    <>
      <ClockProvider now={PINNED}>
        <Reading />
      </ClockProvider>
      <Reading />
    </>,
  );

  const [inside, outside] = view.getAllByTestId("now").map((node) => node.textContent ?? "");
  assert.equal(inside, String(PINNED));
  assert.ok(
    Math.abs(Number(outside) - before) < 1_000,
    `a reader outside the provider was pinned too: ${outside}`,
  );
  view.unmount();
});

test("a pinned reading does not move when the clock does", async (t) => {
  // The pin beats the tick, which is the property a committed screenshot rests
  // on. That it also *drops the subscription* — a pinned cell has no reason to
  // hold the interval open, and the catalogue mounts one per cell — is in
  // `useNow` and is not asserted here: nothing this runner can see
  // distinguishes a timer that fired from one that was never taken out.
  t.mock.timers.enable({ apis: ["setInterval", "Date"] });
  const before = Date.now();

  const view = renderPanel(
    <ClockProvider now={PINNED}>
      <Reading />
    </ClockProvider>,
  );

  await act(async () => {
    t.mock.timers.tick(CLOCK_INTERVAL_MS * 3);
  });

  assert.equal(view.getByTestId("now").textContent, String(PINNED));
  assert.equal(
    Date.now(),
    before + CLOCK_INTERVAL_MS * 3,
    "the mocked clock did not advance, so this test proves nothing",
  );
  view.unmount();
});

test("a moment made after the clock's last tick reads as now, not as the future", () => {
  // Found on VerdictAction: the shared clock advances every 30 seconds,
  // so a verdict that had just arrived read "in 4 seconds".
  const tick = Date.UTC(2026, 8, 27, 12, 0);
  const view = renderPanel(
    <ClockProvider now={tick}>
      <RelativeTime value={tick + 4_000} />
      <RelativeTime value={tick + 5 * 60_000} />
      <RelativeTime value={tick + 4_000} now={tick} />
    </ClockProvider>,
  );
  const [fresh, scheduled, asked] = [...view.container.querySelectorAll("time")].map(
    (time) => time.textContent,
  );
  assert.equal(fresh, "now");
  assert.equal(scheduled, "in 5 minutes", "a time genuinely ahead still reads as ahead");
  assert.equal(asked, "in 4 seconds", "a caller's own now is taken as meant");
});
