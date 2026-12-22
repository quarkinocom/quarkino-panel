import assert from "node:assert/strict";
import test from "node:test";

/**
 * A route's own messages, laid over the shell's on the client.
 *
 * The root layout hands the browser every namespace but `screens`, and a page
 * hands over its own screen's through `RouteMessages`, which renders this. The
 * screen has to read both its own words and the shell's, and a nested provider
 * on its own would have replaced the shell's.
 */
import * as React from "react";
import { useTranslations } from "next-intl";
import { render, screen } from "@testing-library/react";

import { LocaleProvider } from "../../src/i18n/LocaleProvider.tsx";
import { MergeMessages } from "../../src/i18n/MergeMessages.tsx";

function Words() {
  const shell = useTranslations("common");
  const own = useTranslations("screens.orders");
  return (
    <p>
      {shell("save")} / {own("title")}
    </p>
  );
}

test("a screen reads its own messages and the shell's under one provider", () => {
  render(
    <LocaleProvider locale="en" messages={{ common: { save: "Save" } }}>
      <MergeMessages messages={{ screens: { orders: { title: "Orders" } } }}>
        <Words />
      </MergeMessages>
    </LocaleProvider>,
  );
  assert.ok(screen.getByText("Save / Orders", { exact: true }));
});
