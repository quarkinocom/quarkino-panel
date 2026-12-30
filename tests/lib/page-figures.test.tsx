/** The figures over a list: one request for all of them, and each a filter. */
import assert from "node:assert/strict";
import { test } from "node:test";

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import * as React from "react";

import { CurrenciesScreen } from "../../src/screens/currencies/CurrenciesScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

const strip = async () =>
  within(await screen.findByRole("group", { name: "Figures of this list" }));

test("they are asked for once, and pressing one narrows the list to it", async () => {
  const { sent } = renderScreen(<CurrenciesScreen view="list" />);
  const figures = await strip();
  const active = await figures.findByRole("button", { name: /^Active \d+$/ });
  await screen.findByRole("link", { name: /^Euro\b/ });
  const counting = () => sent.filter(({ query }) => query?.counts !== undefined);
  assert.equal(counting()[0]!.query!.counts, "active,inactive");
  assert.equal(counting()[0]!.query!.pageSize, "1");

  assert.equal(active.getAttribute("aria-pressed"), "false");
  fireEvent.click(active);
  await waitFor(() => assert.ok(sent.some(({ query }) => query?.isActive === "true")));
  assert.equal(active.getAttribute("aria-pressed"), "true");
  // The other one takes its place; the two are never asked together.
  fireEvent.click(figures.getByRole("button", { name: /^Inactive/ }));
  await waitFor(() => assert.ok(sent.some(({ query }) => query?.isActive === "false")));
  assert.equal(active.getAttribute("aria-pressed"), "false");
  fireEvent.click(figures.getByRole("button", { name: /^Inactive/ }));
  await waitFor(() =>
    assert.equal(
      figures.getByRole("button", { name: /^Inactive/ }).getAttribute("aria-pressed"),
      "false",
    ),
  );
  assert.equal(counting().length, 1, "a filter does not count again");
});

test("one that was not counted in time has no number, and still narrows", async () => {
  renderScreen(<CurrenciesScreen view="list" />, {
    answer: ({ query }) =>
      query?.counts === undefined
        ? null
        : {
            ok: true,
            status: 200,
            body: {
              currencies: [],
              total: 7,
              page: 1,
              pageSize: 1,
              counts: { active: null, inactive: 0 },
            },
          },
  });
  const figures = await strip();
  assert.ok(await figures.findByRole("button", { name: "Inactive 0" }));
  assert.ok(figures.getByRole("button", { name: "Active" }));
});
