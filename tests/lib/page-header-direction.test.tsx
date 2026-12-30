/**
 * The line under a record's title is a sentence in the page's language. When
 * it opens on a Latin key, the key is isolated and the line keeps the page's
 * direction, rather than taking it from its first letter.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen } from "@testing-library/react";

import { CustomerGroupsScreen } from "../../src/screens/customer-groups/CustomerGroupsScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

const as = { permissions: ["customer_groups.*", "currencies.*"], locale: "fa" as const };
const LRI = "⁦";
const PDI = "⁩";

test("a Persian subtitle that opens on a Latin key keeps the page's direction", async () => {
  renderScreen(<CustomerGroupsScreen view="group" params={{ id: "grp_wholesale" }} />, as);
  const line = await screen.findByText((_, node) =>
    Boolean(
      node &&
      node.children.length === 0 &&
      node.textContent?.startsWith(`${LRI}wholesale${PDI}`) &&
      node.textContent.includes("قدرت"),
    ),
  );
  for (let node: Element | null = line; node; node = node.parentElement) {
    assert.notEqual(node.getAttribute("dir"), "auto", "no ancestor guesses from the first letter");
  }
});

test("a row's Latin subtitle is not given its own direction either", async () => {
  renderScreen(<CustomerGroupsScreen view="list" />, as);
  const key = await screen.findByText("wholesale", { exact: true });
  assert.ok(key.getAttribute("dir") === null);
});
