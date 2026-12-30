/**
 * Spec forms: groups and keys drawn from one answer, what a changed key sends,
 * and the three deletions that take what products filled in with them.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { SpecFormsScreen } from "../../src/screens/spec-forms/SpecFormsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["specs.*", "content_types.list"] };
const list = <SpecFormsScreen view="list" />;
const detail = (id = "spf_kitchen") => <SpecFormsScreen view="detail" params={{ id }} />;
const edit = (groupId: string, keyId: string) => (
  <SpecFormsScreen view="keyForm" editing params={{ id: "spf_kitchen", groupId, keyId }} />
);
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;
const submit = () => fireEvent.submit(document.querySelector("form")!);

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the list draws the forms, and each leads to its own page", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: "Kitchenware" });
  assert.equal(link.getAttribute("href"), "/content/spec-forms/spf_kitchen");
  assert.ok(screen.getByText("Retired"));
});

test("a refused list is refused, with nothing to create", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New form" }) === null);
});

test("a key that is taken is said, and the form stays", async () => {
  const { sent, pushed } = renderScreen(<SpecFormsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Books" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "books" } });
  submit();
  assert.ok(await screen.findByText("A form with this key exists."));
  // Said on the key itself, where it is changed, and not in a banner over the form.
  await waitFor(() =>
    assert.equal(screen.getByLabelText(/^Key/).getAttribute("aria-invalid"), "true"),
  );
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Books",
    description: null,
    isActive: true,
    key: "books",
  });
  assert.deepEqual(pushed, []);
});

test("every group is drawn with its keys, and offers a key of its own", async () => {
  renderScreen(detail(), as);
  assert.ok(await screen.findByRole("row", { name: /Body material/ }));
  assert.ok(screen.getByRole("row", { name: /Diameter/ }));
  assert.ok(screen.getByText("This group has no keys"));
  const add = screen.getByRole("link", { name: "New key in “Size and weight”" });
  assert.equal(add.getAttribute("href"), "/content/spec-forms/spf_kitchen/keys/new?group=spg_size");
});

test("somebody who may only look is offered no change", async () => {
  renderScreen(detail(), { permissions: ["specs.view", "specs.list"] });
  await screen.findByRole("row", { name: /Diameter/ });
  assert.ok(screen.queryByRole("link", { name: /New key/ }) === null);
  assert.ok(screen.queryByRole("button", { name: /Order the/ }) === null);
  assert.ok(screen.queryByRole("button", { name: "New group" }) === null);
});

test("a form with no groups asks for a group before a key", async () => {
  renderScreen(detail("spf_old"), as);
  assert.ok(await screen.findByText("No groups yet"));
  assert.ok(screen.queryByRole("link", { name: "New key" }) === null);
});

test("the order of the groups is sent whole", async () => {
  const { sent } = renderScreen(detail(), as);
  fireEvent.click(await screen.findByRole("button", { name: "Order the groups" }));
  const dialog = await screen.findByRole("dialog");
  const later = within(dialog).getAllByRole("button", { name: /later/i })[0]!;
  fireEvent.click(later);
  fireEvent.click(within(dialog).getByRole("button", { name: "Save the order" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/spec-forms/spf_kitchen/groups/reorder");
  assert.deepEqual(writes(sent)[0]!.body, { orderedIds: ["spg_material", "spg_size", "spg_care"] });
});

test("a new key goes into the group it was asked from, with its rules", async () => {
  const { sent, pushed } = renderScreen(
    <SpecFormsScreen view="keyForm" params={{ id: "spf_kitchen", group: "spg_material" }} />,
    as,
  );
  fireEvent.change(await screen.findByLabelText(/^Label/), { target: { value: "Height" } });
  fireEvent.change(screen.getByLabelText(/^Machine key/), { target: { value: "height" } });
  assert.equal(screen.queryByLabelText(/^Unit/), null);
  fireEvent.change(screen.getByLabelText(/^Type/), { target: { value: "NUMBER" } });
  // Only what a number has is asked of one.
  assert.equal(screen.queryByLabelText(/^Options/), null);
  fireEvent.change(await screen.findByLabelText(/^Unit/), { target: { value: "cm" } });
  submit();
  await waitFor(() => assert.deepEqual(pushed, ["/content/spec-forms/spf_kitchen"]));
  const [added] = writes(sent);
  assert.equal(call(added!), "POST /admin/spec-forms/spf_kitchen/groups/spg_material/keys");
  assert.deepEqual(added!.body, {
    key: "height",
    label: "Height",
    type: "NUMBER",
    isActive: true,
    unit: "cm",
  });
});

test("changing one rule sends the rest along with it, as the server replaces them whole", async () => {
  const { sent } = renderScreen(edit("spg_size", "spk_diameter"), as);
  const help = (await screen.findByLabelText(/^Help/)) as HTMLInputElement;
  fireEvent.change(help, { target: { value: "Across the rim" } });
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    label: "Diameter",
    isActive: true,
    config: { placeholder: "28", help: "Across the rim", min: 10, max: 60 },
  });
});

test("a key that is not there says so", async () => {
  renderScreen(edit("spg_size", "nope"), as);
  assert.ok(await screen.findByText("Not found"));
  assert.ok(document.querySelector("form") === null);
});

test("a key is translated with the options it has, by their own text", async () => {
  const { sent } = renderScreen(detail(), as);
  await openRowMenu("Body material");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Translate" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Translate “Body material”"));
  // It opens on what is there, so what is there is not lost.
  assert.ok(await within(dialog).findByDisplayValue("Stainless steel"));
  fireEvent.change(within(dialog).getByLabelText(/^Cast iron/), { target: { value: "Iron" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PUT /admin/i18n/translatable/specKey/spk_body");
  assert.deepEqual(writes(sent)[0]!.body, {
    locale: "en",
    values: { options: { Steel: "Stainless steel", "Cast iron": "Iron" } },
  });
});

test("deleting a key asks for the key itself", async () => {
  const { sent } = renderScreen(detail(), as);
  await openRowMenu("Non-stick");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete key" }));
  const dialog = await screen.findByRole("alertdialog");
  const erase = within(dialog).getByRole("button", { name: "Delete key" }) as HTMLButtonElement;
  assert.equal(erase.disabled, true);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "non_stick" } });
  fireEvent.click(erase);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(
    call(writes(sent)[0]!),
    "DELETE /admin/spec-forms/spf_kitchen/groups/spg_material/keys/spk_stick",
  );
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "فرم‌های مشخصات" }));
});

test("a form deleted from its own page is not read again, so nothing answers 404", async () => {
  const { sent } = renderScreen(detail("spf_old"), as);
  await screen.findByRole("heading", { level: 1, name: "Electronics (old)" });
  const more = screen
    .getAllByRole("button")
    .find(
      (one) =>
        one.getAttribute("aria-haspopup") &&
        /Electronics/.test(one.textContent + (one.getAttribute("aria-label") ?? "")),
    )!;
  fireEvent.keyDown(more, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete form" }));
  const confirm = await screen.findByRole("button", { name: "Delete forever" });
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "electronics-v1" } });
  fireEvent.click(confirm);
  await waitFor(() => assert.ok(sent.some(({ method }) => method === "DELETE")));
  const at = sent.findIndex(({ method }) => method === "DELETE");
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.ok(
    sent.slice(at + 1).every(({ path }) => !path.endsWith("/admin/spec-forms/spf_old")),
    "the deleted form was read again",
  );
});

test("each part says how much of it is translated, and where the form is used", async () => {
  renderScreen(detail("spf_kitchen"), { permissions: ["specs.*", "content_types.*"] });
  assert.ok(await screen.findByText("It is no content type’s default form."));
  // Its label is said and most of its options are not.
  assert.ok(within(screen.getByRole("row", { name: /Body material/ })).getByText("EN"));
  assert.ok(within(screen.getByRole("row", { name: /Non-stick/ })).getByText("Missing"));
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Translations" }), { button: 0 });
  const row = (name: RegExp) => screen.findByRole("row", { name });
  assert.match((await row(/^Form name/)).textContent, /Done$/);
  assert.match((await row(/^Group: Care/)).textContent, /Missing$/);
  assert.match((await row(/^Keys/)).textContent, /Partial$/);
});
