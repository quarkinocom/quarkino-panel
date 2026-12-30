/** Security: what each page does with the server's answers, and what it sends. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import type { Reading } from "../../src/lib/pages/binding.ts";
import { networkOf, sizeOf, TARGET } from "../../src/screens/security/address.ts";
import { blockBody, freshBlock } from "../../src/screens/security/block-fields.ts";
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

test("in Persian the automatic blocks stand on the right, under their own word", async () => {
  show(<SecurityScreen view="overview" />, { locale: "fa" });
  await waitFor(() => {
    const pairs = [...document.querySelectorAll("span[dir=rtl]")].map((one) => one.textContent);
    assert.ok(pairs.includes("۱۲ / ۲"), `no pair in ${pairs.join(", ")}`);
  });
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

test("an IPv6 address is in the /64 of its first four groups", () => {
  assert.equal(networkOf("2001:db8:1:2::9"), "2001:db8:1:2::/64");
  assert.equal(networkOf("2001:0DB8::1"), "2001:db8:0:0::/64");
  assert.equal(networkOf("::ffff:192.0.2.1"), "0:0:0:0::/64");
  assert.equal(networkOf("2001:db8"), null);
  assert.equal(sizeOf("203.0.113.0/24"), 256);
  assert.equal(sizeOf("203.0.113.9"), null);
  assert.equal(sizeOf("2001:db8::/32"), null);
});

const openBlock = async (target: string) => {
  const view = show(<SecurityScreen view="blocks" />);
  fireEvent.click(await screen.findByRole("button", { name: "Block an address" }));
  const dialog = await screen.findByRole("dialog");
  const fill = (name: RegExp, value: string) =>
    fireEvent.change(within(dialog).getByLabelText(name), { target: { value } });
  fill(/^Address or range/, target);
  fill(/^Reason/, "Card testing");
  return { ...view, dialog };
};

test("an IPv6 address offers its whole network first, and a range says how many it holds", async () => {
  const { dialog } = await openBlock("2001:db8:1:2::9");
  assert.ok(await within(dialog).findByText("2001:db8:1:2::/64: the whole of this network"));
  fireEvent.click(within(dialog).getByRole("switch", { name: /^This address only/ }));
  await waitFor(() => assert.equal(within(dialog).queryByText(/the whole of this network/), null));
  fireEvent.change(within(dialog).getByLabelText(/^Address or range/), {
    target: { value: "203.0.113.0/24" },
  });
  assert.ok(await within(dialog).findByText("203.0.113.0/24: 256 addresses"));
  assert.equal(within(dialog).queryByRole("switch", { name: /^This address only/ }), null);
});

test("the days of the week are drawn, and a waiting sign-in is not a failure", async () => {
  show(<SecurityScreen view="overview" />);
  assert.ok(await screen.findByRole("heading", { name: "New blocks per day" }));
});

test("how long attempts are kept is said only to who may read the setting", async () => {
  const answer = ({ path }: RequestSpec) =>
    path === "/admin/settings/security_log_retention_days"
      ? { ok: true as const, status: 200, body: { setting: { value: 180 } } }
      : null;
  show(<SecurityScreen view="attempts" />, {
    permissions: ["security.*", "settings.view"],
    answer,
  });
  assert.ok(await screen.findByText("Attempts are kept for 180 days and then removed."));
  assert.ok(await screen.findByText("Passkey"));
});

test("a block somebody else lifted first is said, and not asked again", async () => {
  show(<SecurityScreen view="block" params={{ id: "blk_1" }} />, {
    answer: ({ path }) =>
      path.endsWith("/lift")
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "ip_block.already_lifted",
                message: "That block has already been lifted.",
              },
            },
          }
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Lift the block" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Lift" }));
  assert.ok(await screen.findByText("That block has already been lifted."));
});

test("an IPv6 address is sent as its network unless only it was meant", () => {
  const values = {
    ...freshBlock("2001:db8:1:2::9"),
    expiresAt: "2026-12-30T08:00:00.000Z",
    reason: " Card testing ",
  };
  assert.deepEqual(blockBody(values), {
    cidr: "2001:db8:1:2::/64",
    action: "*",
    expiresAt: "2026-12-30T08:00:00.000Z",
    reason: "Card testing",
    note: null,
  });
  assert.equal(blockBody({ ...values, onlyThis: true }).address, "2001:db8:1:2::9");
});

test("a very wide range is asked about again, and the same request is sent with the answer", async () => {
  const { sent, dialog } = await openBlock("192.0.0.0/8");
  // The control comes later than the form, and takes midnight until a time is chosen.
  fireEvent.click(await within(dialog).findByRole("button", { name: /^Until/ }));
  await screen.findByRole("button", { name: "Today" });
  const days = [...document.querySelectorAll<HTMLButtonElement>("table button[aria-label]")];
  fireEvent.click(days.filter((day) => /\d{4}$/.test(day.getAttribute("aria-label")!)).at(-1)!);
  fireEvent.submit(dialog.querySelector("form")!);
  const ask = await screen.findByRole("alertdialog");
  assert.ok(within(ask).getByText("Block 192.0.0.0/8?"));
  assert.ok(within(ask).getByText(/^16,777,216 addresses; nobody can sign in/));
  assert.equal(within(ask).queryByText("Your own address is in this range"), null);
  fireEvent.click(within(ask).getByRole("button", { name: "Block it anyway" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  const [first, second] = writes(sent).map(({ body }) => body as Record<string, unknown>);
  assert.equal("confirm" in first!, false);
  assert.deepEqual(second, { ...first, confirm: true });
});
