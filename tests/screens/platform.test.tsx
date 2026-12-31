/** The tools a record page shares: labels, the timeline, internal remarks and field history. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import type { Reading } from "../../src/lib/pages/binding.ts";
import { PlatformScreen } from "../../src/screens/platform/PlatformScreen.tsx";
import { restorable, toolsOf } from "../../src/screens/platform/records.ts";
import { readinessOf, type Vendor } from "../../src/screens/platform/vendors.ts";
import { refusal, renderScreen, type ScreenOptions } from "../support/screen.tsx";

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
  assert.ok(restorable({ ...at, targetType: "message_override" }, change, "UPDATE", reading));
  assert.equal(restorable(at, change, "CREATE", reading), null);
  assert.equal(restorable(at, { ...change, truncated: true }, "UPDATE", reading), null);
  assert.equal(restorable(at, { ...change, valuesRecorded: false }, "UPDATE", reading), null);
});

test("a label is made with the server's own names for what it goes on", async () => {
  const { sent } = show(<PlatformScreen view="labels" />);
  fireEvent.click(await screen.findByRole("button", { name: "New label" }));
  const dialog = within(await screen.findByRole("dialog"));
  // The kinds are those core says can carry one.
  assert.ok(await dialog.findByText("Order"));
  assert.equal(dialog.queryByText("User content"), null);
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
  assert.ok(sent.some(({ query }) => query?.ownerType === "orders"));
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
      path === "/admin/labels/records/orders/ord_1" ? refusal(403, "FORBIDDEN", "No.") : null,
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
  fireEvent.click(await screen.findByRole("menuitem", { name: "Rename and translate" }));
  const dialog = within(await screen.findByRole("dialog"));
  const name = dialog.getAllByRole("textbox", { name: /^Name/ })[0] as HTMLInputElement;
  assert.equal(name.value, "VIP");
  fireEvent.change(name, { target: { value: "Gold" } });
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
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

test("a step is recorded from those the server declares for the record", async () => {
  const { sent } = show(record("order", "ord_1"));
  fireEvent.click(await screen.findByRole("button", { name: "Record a step" }));
  const dialog = within(await screen.findByRole("dialog"));
  assert.equal(dialog.getAllByRole("radio").length, 3);
  fireEvent.click(dialog.getByRole("radio", { name: "Handed to the courier" }));
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: " Two boxes " } });
  fireEvent.click(dialog.getByRole("button", { name: "Record step" }));
  await waitFor(() =>
    assert.deepEqual(writes(sent), [
      {
        call: "POST /admin/timeline/order/ord_1/nodes",
        body: { kind: "fulfilment", type: "handed_to_courier", note: "Two boxes" },
      },
    ]),
  );
});

test("anybody may pin a remark that is not theirs", async () => {
  const { sent } = show(record("user", "usr_negar"));
  await screen.findByText("Called; we fixed her second address.");
  fireEvent.click(screen.getAllByRole("button", { name: /^(Pin|Unpin)$/ })[0]!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [{ call, body }] = writes(sent) as [{ call: string; body: object }];
  assert.match(call, /^PATCH \/admin\/remarks\//);
  assert.deepEqual(Object.keys(body), ["isPinned"]);
});

const vendor = (more: Partial<Vendor>) =>
  ({
    id: "a",
    purpose: "vision",
    enabled: true,
    position: 0,
    credentialFields: ["apiKey"],
    requiredCredentialFields: ["apiKey"],
    ...more,
  }) as Vendor;

test("a use of the assistant names the first thing it still lacks", () => {
  const state = (vendors: Vendor[], on?: string[]) =>
    readinessOf("vision", vendors, on && new Set(on)).state;
  const both = ["content_automation", "image_description"];
  assert.equal(state([], both), "none");
  assert.equal(state([vendor({ purpose: "assist" })], both), "none");
  assert.equal(state([vendor({ enabled: false, credentialFields: [] })], both), "key");
  assert.equal(state([vendor({ enabled: false })], both), "off");
  assert.equal(state([vendor({})], ["content_automation"]), "feature");
  assert.equal(state([vendor({})], both), "on");
  assert.equal(state([vendor({})]), "unknown");
});

const OWNER = {
  permissions: ["settings.list", "settings.create", "settings.edit", "features.list"],
};

test("the vendors page leads from no vendor to one that is on", async () => {
  const { sent } = show(<PlatformScreen view="vendors" />, OWNER);
  // Translation has a vendor, and its feature is off.
  assert.ok(await screen.findByRole("link", { name: "Go to Features" }));
  fireEvent.click(screen.getByRole("button", { name: "Add: Assist" }));
  const dialog = within(await screen.findByRole("dialog"));
  assert.ok(
    (dialog.getByRole("radio", { name: "Assist" }) as HTMLInputElement).matches(
      ":checked, [aria-checked=true]",
    ),
  );
  const type = (name: RegExp, value: string) =>
    fireEvent.change(dialog.getByRole("textbox", { name }), { target: { value } });
  type(/^Name/, "Text model");
  type(/^Key/, "assist-main");
  type(/^Service address/, "https://models.example.com/v1");
  type(/^Model/, "sample-model");
  fireEvent.click(dialog.getByRole("button", { name: "Add" }));
  // On, it needs its key, so nothing is sent before there is one.
  await waitFor(() =>
    assert.equal(dialog.getByLabelText(/^API key/).getAttribute("aria-invalid"), "true"),
  );
  assert.equal(writes(sent).length, 0);
  fireEvent.change(dialog.getByLabelText(/^API key/), { target: { value: "sample" } });
  fireEvent.click(dialog.getByRole("button", { name: "Add" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0], {
    call: "POST /admin/automation/providers",
    body: {
      key: "assist-main",
      name: "Text model",
      purpose: "assist",
      providerKey: "openai_compatible",
      position: 0,
      enabled: true,
      settings: { baseUrl: "https://models.example.com/v1", model: "sample-model" },
      credentials: { apiKey: "sample" },
    },
  });
});

test("editing a vendor keeps its key and what the form does not know", async () => {
  const { sent } = show(<PlatformScreen view="vendors" />, OWNER);
  const row = await screen.findByRole("row", { name: /Translation model/ });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
  const dialog = within(await screen.findByRole("dialog"));
  fireEvent.change(dialog.getByRole("textbox", { name: /^Model/ }), {
    target: { value: "sample-2" },
  });
  fireEvent.click(dialog.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    assert.deepEqual(writes(sent), [
      {
        call: "PATCH /admin/automation/providers/apr_1",
        body: {
          name: "Translation model",
          position: 0,
          enabled: true,
          settings: {
            region: "eu",
            endpoint: "https://models.example.com/v1",
            model: "sample-2",
            timeoutMs: 30_000,
            pricePerMillionMinor: 200,
          },
        },
      },
    ]),
  );
});

test("how many suggestions were kept is read under each action's own name", async () => {
  show(<PlatformScreen view="vendors" />, OWNER);
  const tab = await screen.findByRole("tab", { name: "Suggestion quality" });
  fireEvent.mouseDown(tab, { button: 0 });
  await screen.findByText("Summarise this entry");
  // What has no rate into the reporting currency is said beside it, never added to it.
  assert.ok(screen.getByText(/€0\.04 \+ .*6,000/));
});

test("an account is tried on a press, and what came of it stays on the screen", async () => {
  const { sent } = show(<PlatformScreen view="vendors" />, OWNER);
  const row = await screen.findByRole("row", { name: /Vision model/ });
  fireEvent.keyDown(within(row).getByRole("button", { name: /Vision model/ }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Try the account" }));
  const dialog = within(await screen.findByRole("dialog"));
  // It says first that it may cost something, and sends nothing until it is pressed.
  assert.ok(dialog.getByText(/It may cost a trifle/));
  assert.equal(writes(sent).length, 0);
  fireEvent.click(dialog.getByRole("button", { name: "Try it" }));
  assert.ok(await dialog.findByText("Nothing was sent"));
  assert.ok(dialog.getByText(/Nothing was charged/));
  assert.equal(writes(sent)[0]!.call, "POST /admin/automation/providers/apr_2/verify");
});
