/**
 * Texts people accept: a draft that is written and published for good, and a
 * published one that is only read.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { DocumentsScreen } from "../../src/screens/documents/DocumentsScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

const all = { permissions: ["terms_documents.*"] };
const terms = { key: "terms" };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const type = (field: HTMLElement, value: string) => {
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};
const menuOf = async (name: string) => {
  const [menu] = await screen.findAllByRole("button", { name: `Actions for ${name}` });
  fireEvent.keyDown(menu!, { key: "Enter" });
};

test("the list says what is in force and who is asked", async () => {
  renderScreen(<DocumentsScreen view="list" />, all);
  assert.ok((await screen.findAllByText("Terms of use")).length > 0);
  assert.ok(screen.getAllByText("Version 3").length > 0);
  assert.ok(screen.getAllByText("None").length > 0);
  assert.ok(screen.getAllByText("Optional").length > 0);
});

test("a scheduled version is announced above the tabs, whichever is open", async () => {
  renderScreen(<DocumentsScreen view="detail" params={terms} />, all);
  assert.ok(await screen.findByText(/^Version 4 takes effect on /));
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Text in force" }), { button: 0 });
  assert.ok(await screen.findByText("The terms of version 3."));
  assert.ok(screen.getByText(/^Version 4 takes effect on /));
});

test("a document with nothing published has nothing to read, and announces nothing", async () => {
  renderScreen(<DocumentsScreen view="detail" params={{ key: "lookup-terms" }} />, all);
  assert.ok(await screen.findByText("No version in force"));
  assert.ok(screen.queryByText(/takes effect on/) === null);
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Text in force" }), { button: 0 });
  assert.ok(await screen.findByText(/there is no text to read/));
});

test("only a draft is edited or published, and publishing asks for the word", async () => {
  const { sent } = renderScreen(<DocumentsScreen view="detail" params={terms} />, all);
  await menuOf("Version 3");
  assert.ok(await screen.findByRole("menuitem", { name: "Read the text" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Publish" }) === null);
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await waitFor(() => assert.ok(screen.queryByRole("menu") === null));

  await menuOf("Version 5");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Publish" }));
  const dialog = within(await screen.findByRole("alertdialog"));
  assert.ok(dialog.getByText("Publish version 5?"));
  const publish = dialog.getByRole("button", { name: "Publish for good" }) as HTMLButtonElement;
  assert.ok(publish.disabled);
  type(dialog.getByRole("textbox"), "v5");
  assert.ok(!publish.disabled);
  fireEvent.click(publish);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/documents/terms/versions/5/publish");
});

test("a published version is read in a dialog that leads to a new one", async () => {
  const { pushed } = renderScreen(<DocumentsScreen view="detail" params={terms} />, all);
  await menuOf("Version 2");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Read the text" }));
  const dialog = within(await screen.findByRole("dialog"));
  assert.equal(dialog.getByText("شرایط نسخهٔ ۲.").getAttribute("dir"), "rtl");
  assert.ok(dialog.getByText("Replaced"));
  fireEvent.click(dialog.getByRole("button", { name: "New version" }));
  assert.deepEqual(pushed, ["/system/documents/terms/versions/new"]);
});

test("a new version starts from the text in force, and an emptied language is left out", async () => {
  const { sent, pushed } = renderScreen(<DocumentsScreen view="newVersion" params={terms} />, all);
  type(await screen.findByDisplayValue("The terms of version 3."), "New terms.");
  type(screen.getByDisplayValue("شرایط نسخهٔ 3."), "");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { bodies: { en: "New terms." }, effectiveAt: null });
  await waitFor(() => assert.deepEqual(pushed, ["/system/documents/terms"]));
});

test("a draft is edited at its own address", async () => {
  const { sent } = renderScreen(
    <DocumentsScreen view="version" params={{ key: "terms", version: "5" }} />,
    all,
  );
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Version 5 · draft" }));
  type(await screen.findByDisplayValue("The terms of version 5."), "Better terms.");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/documents/terms/versions/5");
});

test("a published version has no page to be edited on", async () => {
  renderScreen(<DocumentsScreen view="version" params={{ key: "terms", version: "3" }} />, all);
  assert.ok(await screen.findByText("Not found"));
  assert.ok(document.querySelector("form") === null);
});

test("a document is created with the server's own defaults, and opened", async () => {
  const { sent, pushed } = renderScreen(<DocumentsScreen view="list" />, all);
  fireEvent.click(await screen.findByRole("button", { name: "New document" }));
  const dialog = within(await screen.findByRole("dialog"));
  type(dialog.getByLabelText(/^Key/), "returns");
  type(dialog.getByLabelText(/^Title/), "Returns");
  fireEvent.click(dialog.getByRole("button", { name: "Create document" }));
  await waitFor(() => assert.deepEqual(pushed, ["/system/documents/returns"]));
  assert.deepEqual(writes(sent)[0]!.body, {
    key: "returns",
    title: "Returns",
    isRequired: true,
    requiredAtRegistration: false,
  });
});

test("a requirement is dropped after it is confirmed", async () => {
  const { sent } = renderScreen(<DocumentsScreen view="detail" params={terms} />, all);
  await screen.findByRole("heading", { level: 1, name: "Terms of use" });
  await menuOf("Terms of use");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Stop requiring it" }));
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.click(dialog.getByRole("button", { name: "Stop requiring" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { isRequired: false });
});
