/**
 * A screen every organisation shares, seen from one of them: read whole, with a
 * line that says why nothing on it can be changed. And what the menu does not
 * say, refused by the server and drawn as what it is.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { fireEvent, screen } from "@testing-library/react";
import * as React from "react";

import {
  NavigationProvider,
  type SharedOperations,
} from "../../src/lib/navigation/NavigationProvider.tsx";
import { fromServerNavigation } from "../../src/lib/navigation/registry.ts";
import { CurrenciesScreen } from "../../src/screens/currencies/CurrenciesScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

const LINE = /It is changed only from the instance’s own organisation/;

const menu = (items: { key: string; readOnly: boolean }[]) =>
  fromServerNavigation({
    groups: [
      {
        key: "system",
        label: "System",
        items: items.map((item) => ({ ...item, label: item.key, path: `/${item.key}` })),
      },
    ],
  });

const seen = (
  items: { key: string; readOnly: boolean }[],
  ui: React.ReactNode,
  shared?: SharedOperations,
) => (
  <NavigationProvider sections={menu(items)} shared={shared}>
    {ui}
  </NavigationProvider>
);

test("a shared screen is read, says so, and offers no change", async () => {
  renderScreen(
    seen([{ key: "system.currencies", readOnly: true }], <CurrenciesScreen view="list" />),
  );
  assert.ok(await screen.findByRole("link", { name: /^Euro\b/ }));
  assert.ok(screen.getByText(LINE));
  assert.equal(screen.queryByRole("link", { name: "New currency" }), null);
  // The menu of a row keeps what only leads somewhere.
  fireEvent.keyDown(screen.getAllByRole("button", { name: /Euro/ })[0]!, { key: "Enter" });
  assert.equal((await screen.findAllByRole("menuitem")).length, 1);
});

test("its form, opened by address, says where it is done from instead of a refusal", async () => {
  renderScreen(
    seen([{ key: "system.currencies", readOnly: true }], <CurrenciesScreen view="form" />),
  );
  assert.ok(await screen.findByText("This is run from the instance’s own organisation"));
  assert.equal(document.querySelector("form"), null);
});

test("the instance's own organisation sees the screen as it always was", async () => {
  renderScreen(
    seen([{ key: "system.currencies", readOnly: false }], <CurrenciesScreen view="list" />),
  );
  assert.ok(await screen.findByRole("link", { name: "New currency" }));
  assert.equal(screen.queryByText(LINE), null);
});

test("one operation of the instance's is left out of a screen that is otherwise theirs", async () => {
  const shared = { instance: ["createCurrency"], own: [] };
  const items = [
    { key: "system.currencies", readOnly: false },
    { key: "content.menus", readOnly: true },
  ];
  const view = renderScreen(seen(items, <CurrenciesScreen view="list" />, shared));
  assert.ok(await screen.findByRole("link", { name: /^Euro\b/ }));
  assert.equal(screen.queryByRole("link", { name: "New currency" }), null);
  assert.equal(screen.queryByText(LINE), null);
  view.unmount();
  // Where nothing is shared the operator speaks for the instance.
  renderScreen(seen(items.slice(0, 1), <CurrenciesScreen view="list" />, shared));
  assert.ok(await screen.findByRole("link", { name: "New currency" }));
});

test("a read the server refuses as the instance's is not a missing permission", async () => {
  renderScreen(<CurrenciesScreen view="list" />, {
    answer: () => ({
      ok: false,
      status: 403,
      body: {
        error: { code: "FORBIDDEN", key: "organization.instance_only", message: "Not from here." },
      },
    }),
  });
  assert.ok(await screen.findByText("This is run from the instance’s own organisation"));
});
