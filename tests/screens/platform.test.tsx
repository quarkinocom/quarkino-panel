/** The tools a record page shares: labels, the timeline, internal remarks and field history. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import type { Reading } from "../../src/lib/pages/binding.ts";
import { PlatformScreen } from "../../src/screens/platform/PlatformScreen.tsx";
import { restorable, toolsOf } from "../../src/screens/platform/records.ts";
import { renderScreen, type ScreenOptions } from "../support/screen.tsx";

const show = (ui: React.ReactElement, options: ScreenOptions = {}) =>
  renderScreen(ui, { permissions: ["users.list"], ...options });
const writes = (sent: readonly RequestSpec[]) =>
  sent
    .filter(({ method }) => method !== "GET")
    .map(({ method, path, body }) => ({ call: `${method} ${path}`, body }));
const record = (targetType: string, targetId: string) => (
  <PlatformScreen view="record" params={{ targetType, targetId }} />
);
const reading: Reading = {
  locale: "en",
  words: (key) => key,
  money: (minor, currency) => `${minor} ${currency}`,
};

test("a kind of record has the tools the server keeps for it", () => {
  assert.deepEqual(toolsOf("order"), ["timeline", "remarks", "history"]);
  assert.deepEqual(toolsOf("case"), ["timeline", "remarks"]);
  assert.deepEqual(toolsOf("setting"), ["history"]);
  assert.deepEqual(toolsOf("banner"), []);
});

test("only a setting's whole, recorded value can be put back", () => {
  const at = { targetType: "setting", targetId: "s", changeRecordId: "c" };
  const change = {
    field: "value",
    label: "Value",
    oldValue: null,
    newValue: "45",
    truncated: false,
    valuesRecorded: true,
  };
  assert.deepEqual(restorable(at, change, "UPDATE", reading), {
    ...at,
    field: "value",
    label: "Value",
    now: "45",
    before: "empty-value",
  });
  assert.equal(restorable({ ...at, targetType: "user" }, change, "UPDATE", reading), null);
  assert.equal(restorable(at, change, "CREATE", reading), null);
  assert.equal(restorable(at, { ...change, truncated: true }, "UPDATE", reading), null);
  assert.equal(restorable(at, { ...change, valuesRecorded: false }, "UPDATE", reading), null);
});

test("a label is made with the server's own names for what it goes on", async () => {
  const { sent } = show(<PlatformScreen view="labels" />);
  fireEvent.click(await screen.findByRole("button", { name: "New label" }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.change(dialog.getByRole("textbox", { name: /^Name/ }), {
    target: { value: "Disputed" },
  });
  fireEvent.change(dialog.getByRole("textbox", { name: /^Key/ }), {
    target: { value: "disputed" },
  });
  fireEvent.click(dialog.getByRole("button", { name: "Create label" }));
  await waitFor(() =>
    assert.deepEqual(writes(sent), [
      {
        call: "POST /admin/labels/",
        body: { name: "Disputed", key: "disputed", colour: null, applicableOwnerTypes: [] },
      },
    ]),
  );
});

test("a step is confirmed in the operator's name, and one confirmed already is not asked", async () => {
  const { sent } = show(record("order", "ord_1"));
  await screen.findByText("Confirmed by Amir Kazemi");
  const buttons = screen.getAllByRole("button", { name: "Confirm this step" });
  assert.equal(buttons.length, 1);
  fireEvent.click(buttons[0]!);
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirm" }));
  await screen.findByText("Confirmed by Fixture Operator");
  assert.deepEqual(writes(sent), [
    { call: "POST /admin/timeline/nodes/tln_2/confirm", body: undefined },
  ]);
});

test("a remark is another's to change, and anybody's to answer", async () => {
  const { sent } = show(record("user", "usr_negar"));
  await screen.findByText("Called; we fixed her second address.");
  assert.equal(screen.queryByRole("button", { name: "Edit" }), null);
  assert.equal(screen.queryByRole("button", { name: "Delete" }), null);
  fireEvent.click(screen.getByRole("button", { name: "New remark" }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: " Done. " } });
  fireEvent.click(dialog.getByRole("button", { name: "Post" }));
  await waitFor(() =>
    assert.deepEqual(writes(sent), [
      {
        call: "POST /admin/remarks/user/usr_negar",
        body: { body: "Done.", isPinned: false },
      },
    ]),
  );
});

test("a search of the history waits for all three, and keeps its value out of the address", async () => {
  const { sent, pushed } = show(<PlatformScreen view="history" />, {
    capabilities: ["history:search"],
  });
  const search = await screen.findByRole("button", { name: "Search" });
  fireEvent.click(search);
  await waitFor(() => assert.equal(screen.getAllByText("All three are needed.").length, 2));
  assert.deepEqual(writes(sent), []);
  fireEvent.change(screen.getByRole("combobox", { name: /^Record type/ }), {
    target: { value: "setting" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: /^Field/ }), {
    target: { value: "value" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: /^Value/ }), { target: { value: "45" } });
  fireEvent.click(search);
  const link = await screen.findByRole("link", { name: "cart_hold_minutes" });
  assert.match(link.getAttribute("href")!, /\/system\/records\/setting\/cart_hold_minutes$/);
  assert.deepEqual(writes(sent), [
    {
      call: "POST /admin/history/search",
      body: {
        targetType: "setting",
        field: "value",
        value: "45",
        locale: "en",
        page: 1,
        pageSize: 20,
      },
    },
  ]);
  assert.deepEqual(pushed, []);
});

test("an operator without the capability is told, and nothing is asked", async () => {
  const { sent } = show(<PlatformScreen view="history" />);
  await waitFor(() => assert.equal(screen.queryByRole("button", { name: "Search" }), null));
  assert.deepEqual(writes(sent), []);
});

test("a setting's earlier value is put back from its history", async () => {
  const { sent } = show(record("setting", "cart_hold_minutes"));
  fireEvent.click(await screen.findByRole("button", { name: "Restore the previous value" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText(/“45” to “30”/));
  fireEvent.click(within(dialog).getByRole("button", { name: "Restore" }));
  await waitFor(() =>
    assert.deepEqual(writes(sent), [
      {
        call: "POST /admin/history/setting/cart_hold_minutes/restore",
        body: { changeRecordId: "chr_2", fields: ["value"] },
      },
    ]),
  );
});

test("a record's labels are read, and one kept for other operators cannot be taken off", async () => {
  const { sent } = show(record("order", "ord_1"));
  assert.ok(await screen.findByRole("heading", { name: "Labels on this record" }));
  await screen.findByText("Phone follow-up");
  assert.ok(screen.getByText("Fraud review"));
  assert.ok(screen.getByText("Kept for other operators"));
  assert.ok(screen.queryByRole("button", { name: "Remove the “Fraud review” label" }) === null);
  assert.ok(
    sent.some(
      ({ method, path }) => method === "GET" && path === "/admin/labels/records/orders/ord_1",
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Remove the “Phone follow-up” label" }));
  await screen.findByText("Label removed", { exact: true });
  assert.deepEqual(writes(sent), [
    { call: "DELETE /admin/labels/phone_follow_up/on/orders/ord_1", body: undefined },
  ]);
  await waitFor(() => assert.ok(screen.queryByText("Phone follow-up") === null));
});

test("adding a label offers only those this operator may put on this kind of record", async () => {
  const { sent } = show(record("order", "ord_1"));
  fireEvent.click(await screen.findByRole("button", { name: "Add a label" }));
  const dialog = within(await screen.findByRole("dialog"));
  await dialog.findByRole("option", { name: "VIP" });
  // Already on it, and kept for others: neither is offered.
  assert.ok(dialog.queryByRole("option", { name: "Phone follow-up" }) === null);
  assert.ok(dialog.queryByRole("option", { name: "Fraud review" }) === null);
  fireEvent.change(dialog.getByRole("combobox", { name: /^Label/ }), {
    target: { value: "vip" },
  });
  fireEvent.click(dialog.getByRole("button", { name: "Add" }));
  await waitFor(() =>
    assert.deepEqual(writes(sent), [
      { call: "PUT /admin/labels/vip/on/orders/ord_1", body: undefined },
    ]),
  );
});

test("a record whose labels this operator may not read shows none, and keeps its tools", async () => {
  show(record("order", "ord_1"), {
    answer: ({ path }) =>
      path === "/admin/labels/records/orders/ord_1"
        ? { ok: false, status: 403, body: { error: { code: "FORBIDDEN", message: "No." } } }
        : null,
  });
  await screen.findByText("Confirmed by Amir Kazemi");
  assert.ok(screen.queryByRole("heading", { name: "Labels on this record" }) === null);
  assert.ok(screen.queryByText("No.") === null);
});

test("a kind of record no label goes on has no labels box", async () => {
  show(record("setting", "cart_hold_minutes"));
  await screen.findByRole("button", { name: "Restore the previous value" });
  assert.ok(screen.queryByRole("heading", { name: "Labels on this record" }) === null);
});

test("a label is renamed with its translations, and its key is kept", async () => {
  const { sent } = show(<PlatformScreen view="labels" />);
  const row = await screen.findByRole("row", { name: /VIP/ });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Rename" }));
  const dialog = within(await screen.findByRole("dialog"));
  const name = dialog.getAllByRole("textbox", { name: /^Name/ })[0] as HTMLInputElement;
  assert.equal(name.value, "VIP");
  fireEvent.change(name, { target: { value: "Gold" } });
  fireEvent.click(dialog.getByRole("button", { name: "Save name" }));
  await waitFor(() =>
    assert.deepEqual(writes(sent), [
      {
        call: "PATCH /admin/labels/lbl_2",
        body: { name: "Gold", translations: { fa: { name: "مشتری ویژه" } } },
      },
    ]),
  );
  await screen.findByText("Label renamed", { exact: true });
});
