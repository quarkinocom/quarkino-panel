/** An action that opens another screen, and one that would do nothing. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen } from "@testing-library/react";

import { ActionButton } from "../../src/lib/pages/actions.tsx";
import type { PageBinding } from "../../src/lib/pages/binding.ts";
import { bindingProblems } from "../../src/lib/pages/check.ts";
import { PageProvider } from "../../src/lib/pages/PageProvider.tsx";
import type { PageAction, PageConfig } from "../../src/lib/pages/schema.ts";
import { renderScreen } from "../support/screen.tsx";

const open: PageAction = { id: "open-order", label: "Open the order" };
const config = {
  id: "test",
  views: { list: { kind: "custom", title: "t", path: "/things", actions: [open] } },
  dialogs: {},
} as unknown as PageConfig;
const Nothing = () => null;
const binding = {
  views: { list: { kind: "custom", component: Nothing } },
  actions: {
    "open-order": {
      href: ({ orderId }: { orderId: string | null }) =>
        orderId && `/commerce/orders/${encodeURIComponent(orderId)}`,
    },
  },
} as unknown as PageBinding;

const mount = (orderId: string | null) =>
  renderScreen(
    <PageProvider config={config} binding={binding} t={String} params={{}}>
      <ActionButton action={open} subject={{ record: { orderId }, name: "Thing", params: {} }} />
    </PageProvider>,
  );

test("an action leads to another screen's page, where the record has one", () => {
  const { unmount } = mount("ord_1");
  assert.equal(
    screen.getByRole("link", { name: "Open the order" }).getAttribute("href"),
    "/commerce/orders/ord_1",
  );
  unmount();
  mount(null);
  assert.equal(screen.queryByText("Open the order"), null);
});

test("an action that would do nothing is a problem", () => {
  const dead = "actions.open-order does nothing when it is pressed";
  assert.ok(!bindingProblems(config, binding).includes(dead));
  assert.ok(bindingProblems(config, { ...binding, actions: {} }).includes(dead));
});
