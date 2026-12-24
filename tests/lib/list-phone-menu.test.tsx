/** A list page on a phone: its ⋯ sits on the title's line, not alone under the count. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen } from "@testing-library/react";

import { MOBILE_QUERY } from "../../src/hooks/useMediaQuery.ts";
import { CustomerGroupsScreen } from "../../src/screens/customer-groups/CustomerGroupsScreen.tsx";
import { setMediaQuery } from "../support/dom.ts";
import { renderScreen } from "../support/screen.tsx";

setMediaQuery(MOBILE_QUERY, true);

test("a list's ⋯ is on its title's line on a phone", async () => {
  renderScreen(<CustomerGroupsScreen view="list" />, {
    permissions: ["customer_groups.*", "price_lists.*", "users.*"],
  });
  const menu = await screen.findByRole("button", { name: /^Actions for/ });
  const heading = screen.getByRole("heading", { level: 1 });
  assert.ok(heading.parentElement!.contains(menu), "the ⋯ is not beside the title");
});
