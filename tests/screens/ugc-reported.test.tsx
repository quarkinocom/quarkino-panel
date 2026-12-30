/** The reported queue: the reviews and comments list, asked for reported posts only. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { UgcReportedScreen } from "../../src/screens/ugc-reported/UgcReportedScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

const as = { permissions: ["ugc.*"] };

test("only posts that were reported are listed, and the request says so", async () => {
  const { sent } = renderScreen(<UgcReportedScreen view="list" />, as);
  assert.ok(await screen.findByRole("row", { name: /Lovely and fresh/ }));
  assert.ok(screen.queryByRole("row", { name: /^Worth it/ }) === null);
  const asked = sent.find(({ path }: RequestSpec) => path === "/admin/ugc/");
  assert.equal(asked?.query?.reportedOnly, "true");
});

test("a reported post can be approved from its row", async () => {
  const { sent } = renderScreen(<UgcReportedScreen view="list" />, as);
  const row = await screen.findByRole("row", { name: /Lovely and fresh/ });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup") === "menu")!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Approve" }));
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Approve" }),
  );
  await waitFor(() => assert.ok(sent.some(({ method }) => method === "PATCH")));
  const write = sent.find(({ method }) => method === "PATCH")!;
  assert.equal(write.path, "/admin/ugc/ugc_1/moderate");
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(<UgcReportedScreen view="list" />, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "دیدگاه‌های گزارش‌شده" }));
});

test("reported posts are decided many at once, and the queue's saved views stay on the queue", async () => {
  renderScreen(<UgcReportedScreen view="list" />, { permissions: ["ugc.*"] });
  assert.ok((await screen.findAllByRole("checkbox", { name: /Select/ })).length > 0);
  assert.equal(screen.queryByRole("button", { name: /Save as/ }), null);
});

test("each tab is one status of the reported posts", async () => {
  const { sent } = renderScreen(<UgcReportedScreen view="list" />, as);
  assert.ok(await screen.findByRole("button", { name: /^Still shown/ }));
  await waitFor(() =>
    assert.ok(
      sent.some(({ query }) => query?.status === "APPROVED" && query?.reportedOnly === "true"),
    ),
  );
});
