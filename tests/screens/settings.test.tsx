/**
 * Values that are saved one at a time from one form: what is sent, what is not
 * sent again, and the secrets that never reach the page.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { WorkspaceStateProvider } from "../../src/lib/workspace/WorkspaceProvider.tsx";
import { SettingsScreen } from "../../src/screens/settings/SettingsScreen.tsx";
import { renderScreen, type ScreenOptions } from "../support/screen.tsx";

/** What every setting here was read at. */
const READ = "2026-12-01T09:00:00.000Z";

const writes = (sent: readonly RequestSpec[]) =>
  sent
    .filter(({ method }) => method !== "GET")
    .map(({ method, path, body }) => [method, path.split("/settings/")[1], body]);
const show = (view: "page" | "keys", options: ScreenOptions = {}) =>
  renderScreen(<SettingsScreen view={view} />, { permissions: ["settings.*"], ...options });
const save = () => fireEvent.submit(document.querySelector("form")!);
const fill = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

test("one group is open, and only what changed is sent", async () => {
  const { sent } = show("page");
  const name = await screen.findByLabelText(/^Site name/);
  assert.ok(screen.queryByLabelText(/^Contact email/) === null);
  assert.equal(screen.getByRole("link", { name: "General" }).getAttribute("aria-current"), "page");
  // A project's own group is named as the server names it.
  assert.ok(screen.getByRole("link", { name: "loyalty" }));

  fill(name, "New shop");
  save();
  await waitFor(() =>
    assert.deepEqual(writes(sent), [["PATCH", "site_name", { value: "New shop", version: READ }]]),
  );
  assert.ok(await screen.findByText("Settings saved"));
});

test("the subtitle names the organisation an override is saved in, and says so in general outside one", async () => {
  const sample = { id: "org_sample", name: "Sample Store" };
  renderScreen(
    <WorkspaceStateProvider
      value={{ workspaces: [sample], state: { kind: "one", current: sample }, select: () => {} }}
    >
      <SettingsScreen view="page" />
    </WorkspaceStateProvider>,
    { permissions: ["settings.*"] },
  );
  assert.ok(
    await screen.findByText(
      "Each value is saved on its own. You are acting in “Sample Store”: overridable values change for this organisation only.",
    ),
  );
});

test("outside an organisation the subtitle speaks of one in general", async () => {
  show("page");
  assert.ok(await screen.findByText(/^Each value is saved on its own\. Inside an organisation/));
});

test("an emptied value with a format is cleared with null, never sent empty", async () => {
  const { sent } = show("page", { search: "?group=contact" });
  fill(await screen.findByLabelText(/^Contact email/), "");
  save();
  await waitFor(() =>
    assert.deepEqual(writes(sent), [["PATCH", "contact_email", { value: null, version: READ }]]),
  );
});

test("a refused value stays open with its reason, and the saved one is not sent again", async () => {
  const { sent } = show("page", { search: "?group=commerce" });
  fill(await screen.findByLabelText(/^Low stock from/), "500");
  fill(screen.getByLabelText(/^Stock on the product page/), "always");
  save();
  assert.ok(await screen.findByText("This is between 0 and 100."));
  assert.ok(screen.getByText("1 of 2 saved. The rest were refused and stay open."));
  assert.equal(writes(sent).length, 2);

  fill(screen.getByLabelText(/^Low stock from/), "9");
  save();
  await waitFor(() => assert.equal(writes(sent).length, 3));
  assert.deepEqual(writes(sent)[2], [
    "PATCH",
    "commerce_low_stock_threshold",
    { value: 9, version: READ },
  ]);
  await waitFor(() => assert.ok(screen.queryByText("This is between 0 and 100.") === null));
});

test("a secret is never on the page, and goes only when a new one is typed", async () => {
  const { sent } = show("page", { search: "?group=security" });
  const secret = await screen.findByLabelText(/^Captcha secret/);
  assert.equal((secret as HTMLInputElement).value, "");
  save();
  assert.ok(await screen.findByText("Settings saved"));
  assert.deepEqual(writes(sent), []);

  fill(secret, "a-new-one");
  save();
  await waitFor(() =>
    assert.deepEqual(writes(sent), [
      ["PATCH", "security_captcha_secret", { value: "a-new-one", version: READ }],
    ]),
  );
});

test("a second save goes on from the version the first one made", async () => {
  const { sent } = show("page");
  const name = await screen.findByLabelText(/^Site name/);
  fill(name, "One");
  save();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.ok(await screen.findByText("Settings saved"));
  fill(name, "Two");
  save();
  await waitFor(() => assert.equal(writes(sent).length, 2));
  const { version } = writes(sent)[1]![2] as { version: string };
  assert.ok(version > READ, "the version the first answer gave");
  assert.ok(screen.queryByText(/Somebody saved this/) === null);
});

test("a value somebody saved meanwhile is not gone over without a word", async () => {
  let first = true;
  show("page", {
    answer: ({ method }) => {
      if (method !== "PATCH" || !first) return null;
      first = false;
      return {
        ok: false,
        status: 409,
        body: {
          error: {
            code: "CONFLICT",
            key: "common.changed_since_read",
            message: "Somebody saved this after you opened it.",
          },
        },
      };
    },
  });
  fill(await screen.findByLabelText(/^Site name/), "Mine");
  save();
  assert.ok(
    await screen.findByText(/Somebody saved this after you opened it\. Their value: Fixture shop/),
  );
  assert.equal((screen.getByLabelText(/^Site name/) as HTMLInputElement).value, "Mine");
});

test("a stored secret can be emptied, and one the instance made cannot", async () => {
  const { sent } = show("page", { search: "?group=security" });
  const secret = await screen.findByLabelText(/^Captcha secret/);
  assert.match(secret.getAttribute("placeholder")!, /^Set/);
  assert.equal(screen.queryByRole("switch", { name: /Clear “Preview secret”/ }), null);
  fireEvent.click(screen.getByRole("switch", { name: /Clear “Captcha secret”/ }));
  save();
  await waitFor(() =>
    assert.deepEqual(writes(sent), [
      ["PATCH", "security_captcha_secret", { value: "", version: READ }],
    ]),
  );
});

test("a number says what it may be, also where 0 stands apart", async () => {
  const { unmount } = show("page", { search: "?group=commerce" });
  assert.ok(await screen.findByText(/1 to 365 · a whole number/));
  unmount();
  show("page", { search: "?group=security" });
  assert.ok(await screen.findByText(/0, or 30 to 300/));
});

test("the chat push says it needs the instance too, and how that stands", async () => {
  show("page", { search: "?group=helpdesk" });
  assert.ok(await screen.findByText("This switch does nothing alone"));
  assert.ok(screen.getByText(/For the instance now: No/));
});

test("an image is chosen from the library and kept by its id", async () => {
  const { sent } = show("page", {
    search: "?group=branding",
    permissions: ["settings.*", "media.*"],
  });
  const box = await screen.findByRole("combobox", { name: /^Logo/ });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: "a" } });
  const [option] = await screen.findAllByRole("option");
  fireEvent.pointerDown(option!);
  save();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [, key, body] = writes(sent)[0]!;
  assert.equal(key, "logo");
  assert.notEqual((body as { value: string }).value, "ast_logo");
});

test("the way to the model vendors is offered to whoever may read them", async () => {
  show("page");
  const link = await screen.findByRole("link", { name: "Assistant’s model vendors" });
  assert.equal(link.getAttribute("href"), "/system/assistant");
});

test("deleting a key asks for its name", async () => {
  const { sent } = show("keys");
  const row = await screen.findByRole("row", { name: /loyalty_season/ });
  fireEvent.keyDown(within(row).getByRole("button", { expanded: false }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  const button = within(dialog).getByRole("button", { name: "Delete" }) as HTMLButtonElement;
  assert.equal(button.disabled, true);
  fill(within(dialog).getByRole("textbox"), "loyalty_season");
  fireEvent.click(button);
  await waitFor(() => assert.equal(writes(sent).length, 1));
});

test("another group does not throw away what was typed without asking", async () => {
  show("page");
  fill(await screen.findByLabelText(/^Site name/), "Half done");
  fireEvent.click(screen.getByRole("link", { name: "Contact" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Leave without saving?"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Leave" }));
  assert.ok(await screen.findByLabelText(/^Contact email/));
});

test("an override goes back to the instance's value", async () => {
  const { sent } = show("page");
  fireEvent.click(
    await screen.findByRole("button", { name: "Back to the instance value: Site name" }),
  );
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText(/Quarkino/));
  fireEvent.click(within(dialog).getByRole("button", { name: "Return" }));
  await waitFor(() =>
    assert.deepEqual(writes(sent), [["DELETE", "site_name/override", undefined]]),
  );
  await waitFor(() =>
    assert.equal(
      screen.queryByRole("button", { name: "Back to the instance value: Site name" }),
      null,
    ),
  );
});

test("who may only read gets no way to save", async () => {
  show("page", { permissions: ["settings.list"] });
  const name = (await screen.findByLabelText(/^Site name/)) as HTMLInputElement;
  assert.equal(name.disabled, true);
  const button = screen.getByRole("button", { name: "Save the changes" }) as HTMLButtonElement;
  assert.equal(button.disabled, true);
});

test("the list of keys hides a secret and opens a key's properties", async () => {
  const { sent } = show("keys");
  assert.ok((await screen.findAllByText("Set")).length > 0);
  fireEvent.click(screen.getByRole("button", { name: "loyalty_season" }));
  const dialog = await screen.findByRole("dialog");
  fill(within(dialog).getByLabelText(/^Label/), "This season");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() =>
    assert.deepEqual(writes(sent), [
      [
        "PATCH",
        "loyalty_season",
        { label: "This season", isPublic: false, version: READ, sortOrder: 15 },
      ],
    ]),
  );
});

test("a new setting is defined with a value of its type", async () => {
  const { sent } = show("keys");
  fireEvent.click(await screen.findByRole("button", { name: "Define a setting" }));
  const dialog = await screen.findByRole("dialog");
  const field = (name: RegExp) => within(dialog).getByLabelText(name);
  fill(field(/^Key/), "site_name");
  fill(field(/^Label/), "Points");
  fill(field(/^Group/), "loyalty");
  fill(field(/^Type/), "NUMBER");
  fill(field(/^Value/), "12");
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await within(dialog).findByText("A setting with that key already exists."));

  fill(field(/^Key/), "loyalty_points");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.ok(screen.queryByRole("dialog") === null));
  assert.deepEqual(writes(sent).at(-1)![2], {
    key: "loyalty_points",
    label: "Points",
    group: "loyalty",
    type: "NUMBER",
    isPublic: false,
    value: 12,
  });
});

test("in Persian, the keys are counted as settings, in Persian digits", async () => {
  show("keys", { locale: "fa" });
  assert.ok(await screen.findByText(/^[۰-۹]+ تنظیم$/));
});

test("an order number's prefix is asked for only while the numbers are a sequence", async () => {
  show("page", { search: "?group=commerce" });
  const format = await screen.findByLabelText(/^How new orders are numbered/);
  assert.equal(screen.queryByLabelText(/^What stands before an order’s number/), null);
  fireEvent.change(format, { target: { value: "sequence" } });
  assert.ok(await screen.findByLabelText(/^What stands before an order’s number/));
});
