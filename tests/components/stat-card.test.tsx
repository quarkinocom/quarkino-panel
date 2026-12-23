import assert from "node:assert/strict";
import test from "node:test";

/**
 * `StatCard` and the `StatFigure` it shares with `DashboardGrid`: the
 * ways a figure can be confidently wrong.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { StatCard } from "../../src/components/ui/stat-card.tsx";

test("money is minor units: 1,234,567 cents is twelve thousand dollars, not a million", () => {
  const { container } = renderPanel(<StatCard label="Balance" value={1_234_567} currency="USD" />);
  assert.match(container.textContent ?? "", /12(\.3)?K|12,345\.67/);
  assert.doesNotMatch(container.textContent ?? "", /1\.2M|1,234,567/);
});

test("no figure is a dash that says so, and not a zero", () => {
  const { container } = renderPanel(<StatCard label="Balance" value={null} delta={5} />);
  assert.match(container.textContent ?? "", /—/);
  assert.match(container.textContent ?? "", /No figure yet/);
  assert.doesNotMatch(container.textContent ?? "", /\b0\b/);
});

test("the change is neutral whichever way it goes", () => {
  for (const delta of [1_204, -1_204]) {
    const { container, unmount } = renderPanel(
      <StatCard label="Requests" value={18_420} delta={delta} deltaLabel="vs last week" />,
    );
    const html = container.innerHTML;
    assert.doesNotMatch(html, /text-(success|danger)/, `delta ${delta} was coloured`);
    assert.match(container.textContent ?? "", delta > 0 ? /↑/ : /↓/);
    unmount();
  }
});

test('"new" is a count: no arrow, and the number as sent', () => {
  const { container } = renderPanel(
    <StatCard label="Inbox" value={9} delta={2} deltaLabel="new" />,
  );
  assert.doesNotMatch(container.textContent ?? "", /[↑↓]/);
  assert.match(container.textContent ?? "", /2 new/);
});

test("loading draws the card's shape and marks it busy", () => {
  const { container } = renderPanel(<StatCard label="Balance" value={1} loading />);
  assert.ok(container.querySelector(`[aria-busy="true"]`), "the card is marked busy");
  assert.doesNotMatch(container.textContent ?? "", /\$/);
});

test("a money change is minor units too, like the value it changes", () => {
  const { container } = renderPanel(
    <StatCard
      label="Balance"
      value={1_234_567}
      currency="USD"
      delta={-12_000}
      deltaLabel="vs last week"
    />,
  );
  // 12,000 cents is $120, never $12K.
  assert.match(container.textContent ?? "", /\$120/);
  assert.doesNotMatch(container.textContent ?? "", /\$12K/);
});

test("two figures read together stay in their order, left to right, and a missing one is a dash", () => {
  const { container } = renderPanel(<StatCard label="SSE / WebSocket" value={24} second={118} />);
  const pair = container.querySelector("span[dir=ltr]")!;
  assert.match(pair.textContent ?? "", /^24 \/ 118$/);
  const { container: half } = renderPanel(
    <StatCard label="Auto / manual" value={2} second={null} />,
  );
  assert.match(half.textContent ?? "", /2 \/ —/);
  assert.doesNotMatch(half.textContent ?? "", /\/ 0/);
});

test("a chip under the figure, and a figure that is not a number", () => {
  const { getByText } = renderPanel(
    <StatCard
      label="Last run"
      value={null}
      figure={<time>last night</time>}
      chip={{ label: "slow readers", tone: "warning" }}
    />,
  );
  assert.ok(getByText("last night"));
  assert.ok(getByText("slow readers"));
});

test("a change the server sends as a share is a signed chip, in the tone the caller says", () => {
  const { container } = renderPanel(
    <StatCard
      label="Revenue"
      value={18_420}
      delta={1_204}
      deltaPercent={0.124}
      deltaTone="success"
      deltaLabel="vs last month"
    />,
  );
  assert.match(container.textContent ?? "", /\+12\.4%/);
  assert.match(container.textContent ?? "", /vs last month/);
  // The chip stands in for the count, rather than beside it.
  assert.doesNotMatch(container.textContent ?? "", /↑|1,204/);
  assert.match(container.innerHTML, /bg-success-subtle/);
});

test("a share with no tone is neutral, because up is not good", () => {
  const { container } = renderPanel(
    <StatCard label="Refunds" value={40} deltaPercent={-0.05} deltaLabel="vs last month" />,
  );
  assert.match(container.textContent ?? "", /-5%|−5%/);
  assert.doesNotMatch(container.innerHTML, /text-(success|danger)/);
});
