/** Security: what each page does with the server's answers, and what it sends. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import type { Reading } from "../../src/lib/pages/binding.ts";
import { TARGET } from "../../src/screens/security/binding.ts";
import { isSurge, lengthOf, stateOf } from "../../src/screens/security/security.ts";
import { SecurityScreen } from "../../src/screens/security/SecurityScreen.tsx";
import { refusal, renderScreen, type ScreenOptions } from "../support/screen.tsx";

const show = (ui: React.ReactElement, options: ScreenOptions = {}) =>
  renderScreen(ui, { permissions: ["security.*"], ...options });
const writes = (sent: readonly RequestSpec[]) =>
  sent
    .filter(({ method }) => method !== "GET")
    .map(({ method, path, body }) => ({ call: `${method} ${path}`, body }));

test("an address or a range is one, and a name or half an address is not", () => {
  const target = new RegExp(TARGET);
  for (const good of ["203.0.113.9", "203.0.113.0/24", "2001:db8::1", "2001:db8::/32"]) {
    assert.equal(target.test(good), true, good);
  }
  for (const bad of ["203.0.113", "example.com", "300.1.1.1", "203.0.113.0/", ""]) {
    assert.equal(target.test(bad), false, bad);
  }
});

test("a block is over when it was lifted or when its time came", () => {
  const now = Date.parse("2026-12-21T10:00:00.000Z");
  const expiresAt = "2026-12-21T11:00:00.000Z";
  assert.equal(stateOf({ expiresAt }, now), "active");
  assert.equal(stateOf({ expiresAt, liftedAt: "2026-12-21T09:00:00.000Z" }, now), "lifted");
  assert.equal(stateOf({ expiresAt: "2026-12-21T09:59:00.000Z" }, now), "ended");
});

test("one block after a quiet week is not a surge", () => {
  const week = { active: 1, createdThisWeek: 1 };
  assert.equal(isSurge({ ...week, createdToday: 1, weeklyDailyAverage: 0.1 }), false);
  assert.equal(isSurge({ ...week, createdToday: 6, weeklyDailyAverage: 2 }), true);
});

test("a length is said in the largest unit that is exact", () => {
  const reading: Reading = {
    locale: "en",
    words: (key, values) => `${values?.count} ${key}`,
    money: String,
  };
  assert.equal(lengthOf(15, reading), "15 minutes");
  assert.equal(lengthOf(90, reading), "90 minutes");
  assert.equal(lengthOf(360, reading), "6 hours");
  assert.equal(lengthOf(10080, reading), "7 days");
});

test("the overview warns about a surge, and lists what ends soonest", async () => {
  show(<SecurityScreen view="overview" />);
  assert.ok(await screen.findByText("More blocks than usual today"));
  const range = await screen.findByRole("link", { name: "203.0.113.0/24" });
  assert.equal(range.getAttribute("href"), "/system/security/blocks/blk_1");
  assert.ok(await screen.findByText("Unknown account"));
  assert.ok(screen.queryByText("Counters are degraded") === null);
});

test("degraded counters are said before any figure", async () => {
  show(<SecurityScreen view="overview" />, {
    answer: ({ path }) =>
      path === "/admin/security/sensitive-actions"
        ? { ok: true, status: 200, body: { actions: [], countersDegraded: true } }
        : null,
  });
  assert.ok(await screen.findByText("Counters are degraded"));
});

test("a refused list is refused", async () => {
  show(<SecurityScreen view="blocks" />, { answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
});

const fillBlock = async (target: string) => {
  const view = show(<SecurityScreen view="block" params={{ id: "blk_3" }} />);
  fireEvent.click(await screen.findByRole("button", { name: "Block this range again" }));
  const dialog = await screen.findByRole("dialog");
  const field = within(dialog).getByLabelText(/^Address or range/) as HTMLInputElement;
  assert.equal(field.value, "198.51.100.0/28");
  fireEvent.change(field, { target: { value: target } });
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: "Again" } });
  return { ...view, dialog };
};

test("a block without an end is not sent", async () => {
  const { sent, dialog } = await fillBlock("198.51.100.0/28");
  fireEvent.click(within(dialog).getByRole("button", { name: "Block" }));
  await waitFor(() => assert.ok(dialog.querySelector("[aria-invalid=true]") !== null));
  assert.deepEqual(writes(sent), []);
});

test("a lifted block is found among those that are over, and is not lifted again", async () => {
  show(<SecurityScreen view="block" params={{ id: "blk_3" }} />);
  assert.ok(await screen.findByText("It was the office network"));
  assert.ok(screen.queryByRole("button", { name: "Lift the block" }) === null);
});

test("a block nobody has is said to be gone", async () => {
  show(<SecurityScreen view="block" params={{ id: "nope" }} />);
  assert.ok(await screen.findByText("There is no such block"));
});

test("lifting without a note leaves the block's own", async () => {
  const { sent } = show(<SecurityScreen view="block" params={{ id: "blk_1" }} />);
  fireEvent.click(await screen.findByRole("button", { name: "Lift the block" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Lift the block on 203.0.113.0/24?"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Lift" }));
  await waitFor(() =>
    assert.deepEqual(writes(sent), [
      { call: "POST /admin/security/ip-blocks/blk_1/lift", body: {} },
    ]),
  );
});

test("an attempt opens, and hands its address to a block", async () => {
  show(<SecurityScreen view="attempts" />);
  fireEvent.click(await screen.findByRole("button", { name: "admin@example.com" }));
  const attempt = await screen.findByRole("dialog");
  assert.ok(within(attempt).getByText("Wrong password"));
  fireEvent.click(within(attempt).getByRole("button", { name: "Block this address" }));
  const field = (await screen.findByLabelText(/^Address or range/)) as HTMLInputElement;
  assert.equal(field.value, "198.51.100.23");
});

test("the email typed in the search is sent under the backend's own name", async () => {
  const { sent } = show(<SecurityScreen view="attempts" />);
  const box = await screen.findByRole("searchbox");
  fireEvent.change(box, { target: { value: "root@example.com" } });
  fireEvent.keyDown(box, { key: "Enter" });
  await waitFor(() =>
    assert.ok(sent.some(({ query }) => query?.email === "root@example.com" && !("q" in query))),
  );
});

test("the thresholds say how long each block lasts", async () => {
  show(<SecurityScreen view="policies" />);
  const row = await screen.findByRole("row", { name: /Sign in/ });
  assert.ok(within(row).getByText(/15 minutes.*7 days/));
  assert.ok(within(row).getByText("Refuses"));
});

test("a role that may not read security is refused once, before anything is asked", async () => {
  const { sent } = renderScreen(<SecurityScreen view="overview" />, { permissions: ["content.*"] });
  assert.ok(await screen.findByText("Not permitted"));
  assert.deepEqual(
    sent.filter(({ path }) => path.startsWith("/admin/security")),
    [],
  );
});

test("in Persian, the thresholds and the sign-in methods are named, not keyed", async () => {
  show(<SecurityScreen view="policies" />, { locale: "fa" });
  assert.ok((await screen.findAllByText("ورود")).length > 0);
  assert.ok(screen.getByText("واکنش به محتوا"));
  assert.ok(screen.queryByText("React to content") === null);
});

test("an attempt names how the person signed in", async () => {
  show(<SecurityScreen view="attempts" />, { locale: "fa" });
  await screen.findAllByRole("row");
  assert.ok((await screen.findAllByText("رمز عبور")).length > 0);
  assert.ok(screen.queryByText("password") === null);
});

test("automatic and manual blocks this week are one card, the automatic first", async () => {
  show(<SecurityScreen view="overview" />);
  await screen.findByText("Automatic / manual (week)");
  await waitFor(() => {
    const pairs = [...document.querySelectorAll("[dir=ltr]")].map((one) => one.textContent);
    assert.ok(pairs.includes("12 / 2"), `no pair in ${pairs.join(", ")}`);
  });
  assert.equal(screen.queryByText("Manual this week"), null);
  assert.ok(screen.getByText("Daily average 2"));
});

test("the latest failed sign-ins are a glance with no pager, below what ends soonest", async () => {
  show(<SecurityScreen view="overview" />);
  const table = await screen.findByRole("table", { name: "Latest failed sign-ins" });
  assert.ok(await within(table).findByText("Unknown account"));
  assert.equal(screen.queryByRole("button", { name: "Next page" }), null);
  assert.equal(screen.queryByText(/Rows per page/), null);
  // Stacked, what ends soonest is drawn on top; side by side, at the end of the row.
  const ending = screen.getByRole("heading", { name: "Ending soonest" });
  assert.ok(ending.closest(".max-xl\\:order-first"), "what ends soonest is not lifted");
});
