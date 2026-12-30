/**
 * Taxonomies: what the screen sends, what it refuses and what it does not offer.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { TaxonomiesScreen } from "../../src/screens/taxonomies/TaxonomiesScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["taxonomy.*", "content_types.list", "specs.list"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

test("the list draws each taxonomy and leads to its page", async () => {
  renderScreen(<TaxonomiesScreen view="list" />, as);
  const link = await screen.findByRole("link", { name: "Store categories" });
  assert.equal(link.getAttribute("href"), "/content/taxonomy/tax_cat");
  assert.equal(
    screen.getByRole("link", { name: "New taxonomy" }).getAttribute("href"),
    "/content/taxonomy/new",
  );
  // The types it is used on are named, not shown by their keys.
  assert.ok((await screen.findAllByText("Product")).length > 0);
  assert.ok(screen.queryByText("product") === null);
  // Said as words, as the board does, not drawn as chips; none is every type.
  const row = (name: string) => screen.getByRole("row", { name: new RegExp(name) });
  const product = within(row("Store categories")).getByText("Product");
  assert.equal(product.tagName, "BDI");
  assert.equal(product.closest(".rounded-chip"), null);
  assert.ok(within(row("Seasons")).getByText("All types"));
});

test("a refused list is refused and offers nothing to create", async () => {
  renderScreen(<TaxonomiesScreen view="list" />, {
    ...as,
    answer: () => refusal(403, "FORBIDDEN", "Not yours."),
  });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New taxonomy" }) === null);
});

test("a taxonomy is made from the form, with its key, and its page opens", async () => {
  const { sent, pushed } = renderScreen(<TaxonomiesScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Colours" } });
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: "colours" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/content/taxonomy/tax_new_1"]));
  const [made] = writes(sent);
  assert.equal(call(made!), "POST /admin/taxonomies/");
  assert.deepEqual(made!.body, {
    name: "Colours",
    key: "colours",
    hierarchical: true,
    contentTypeKeys: [],
    isActive: true,
  });
});

test("the edit page does not send the key, which never changes", async () => {
  const { sent } = renderScreen(
    <TaxonomiesScreen view="edit" editing params={{ id: "tax_cat" }} />,
    as,
  );
  const name = (await screen.findByLabelText(/^Name/)) as HTMLInputElement;
  assert.equal(name.value, "Store categories");
  fireEvent.change(name, { target: { value: "Shop" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [saved] = writes(sent);
  assert.equal(call(saved!), "PATCH /admin/taxonomies/tax_cat");
  const body = saved!.body as Record<string, unknown>;
  assert.equal(body.name, "Shop");
  assert.equal("key" in body, false);
});

test("a term is edited by its own id", async () => {
  const { sent } = renderScreen(
    <TaxonomiesScreen view="termEdit" editing params={{ id: "tax_cat", termId: "term_pans" }} />,
    as,
  );
  const name = (await screen.findByLabelText(/^Name/)) as HTMLInputElement;
  assert.equal(name.value, "Pans");
  fireEvent.change(name, { target: { value: "Frying pans" } });
  // Its description is on the edit page too, and is sent when it is changed.
  fireEvent.change(screen.getByLabelText(/^Description/), { target: { value: "Cast iron" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [saved] = writes(sent);
  assert.equal(call(saved!), "PATCH /admin/taxonomies/tax_cat/terms/term_pans");
  const body = saved!.body as Record<string, unknown>;
  assert.equal(body.description, "Cast iron");
  // Data nobody touched is not written back.
  assert.equal("metadata" in body, false);
});

test("the tree is drawn, and who may not edit is offered no edit", async () => {
  renderScreen(<TaxonomiesScreen view="detail" params={{ id: "tax_cat" }} />, {
    permissions: ["taxonomy.view", "taxonomy.list"],
  });
  assert.ok(await screen.findByRole("tree"));
  assert.ok(screen.queryByRole("link", { name: "Edit" }) === null);
  assert.ok(screen.queryByRole("link", { name: "New term" }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(<TaxonomiesScreen view="list" />, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "طبقه‌بندی" }));
});

test("a term is made with its address, under the taxonomy it was opened in", async () => {
  const { sent } = renderScreen(
    <TaxonomiesScreen view="termForm" params={{ id: "tax_cat" }} />,
    as,
  );
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Kettles" } });
  fireEvent.change(screen.getByLabelText(/^Slug/), { target: { value: "kettles" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [made] = writes(sent);
  assert.equal(call(made!), "POST /admin/taxonomies/tax_cat/terms");
  assert.deepEqual(made!.body, { name: "Kettles", slug: "kettles", isActive: true });
});

test("a slug that is taken is said on the slug itself", async () => {
  renderScreen(<TaxonomiesScreen view="termForm" params={{ id: "tax_cat" }} />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Pans again" } });
  const slug = screen.getByLabelText(/^Slug/);
  fireEvent.change(slug, { target: { value: "pans" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(slug.getAttribute("aria-invalid"), "true"));
  assert.ok((await screen.findAllByText("This slug is taken here.")).length > 0);
});

test("a taxonomy's settings name the types it is used on, not their keys", async () => {
  renderScreen(<TaxonomiesScreen view="detail" params={{ id: "tax_cat" }} />, as);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: "Settings" }), { button: 0 });
  assert.ok((await screen.findAllByText("Product")).length > 0);
  assert.ok(screen.queryByText("product") === null);
});

test("every term is found by its name, with its taxonomy beside it", async () => {
  const { sent } = renderScreen(<TaxonomiesScreen view="terms" />, as);
  const link = await screen.findByRole("link", { name: /^Pans/ });
  assert.match(link.closest("tr")!.textContent, /Pans.*pans.*Store categories.*Active/);
  assert.ok(sent.some(({ path }) => path === "/admin/terms/"));
});

test("a new page address keeps the old ones, unless the operator says not to", async () => {
  const { sent } = renderScreen(
    <TaxonomiesScreen view="edit" editing params={{ id: "tax_cat" }} />,
    as,
  );
  const path = await screen.findByLabelText(/^Term page address/);
  assert.equal(screen.queryByLabelText(/^Keep the old addresses/), null);
  fireEvent.change(path, { target: { value: "/shop/{slug}" } });
  fireEvent.click(await screen.findByLabelText(/^Keep the old addresses/));
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.pathPattern, "/shop/{slug}");
  assert.equal(body.redirectOldAddresses, false);
});

test("a term is moved under another from its form, and never under its own branch", async () => {
  const { sent } = renderScreen(
    <TaxonomiesScreen view="termEdit" editing params={{ id: "tax_cat", termId: "term_cook" }} />,
    as,
  );
  const parent = (await screen.findByLabelText(/^Move under/)) as HTMLSelectElement;
  await waitFor(() => assert.equal(parent.value, "term_home"));
  assert.deepEqual(
    [...parent.options].filter(({ value }) => value).map(({ textContent }) => textContent),
    ["Home and kitchen", "Home and kitchen › Serveware", "Gift boxes"],
  );
  fireEvent.change(parent, { target: { value: "term_gift" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as Record<string, unknown>).parentId, "term_gift");
});

test("a term's words are read in every language, and one language is emptied", async () => {
  const { sent } = renderScreen(<TaxonomiesScreen view="detail" params={{ id: "tax_cat" }} />, as);
  fireEvent.click(await screen.findByText("Cookware"));
  assert.ok(await screen.findByText("Pots and pans"));
  fireEvent.click(
    screen.getByRole("button", { name: /^Clear the English translation of “Cookware”/ }),
  );
  const dialog = within(await screen.findByRole("alertdialog"));
  fireEvent.click(dialog.getByRole("button", { name: "Clear" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PUT /admin/i18n/translatable/term/term_cook");
  assert.deepEqual(writes(sent)[0]!.body, { locale: "en", values: { name: "" } });
});

test("a translation opens on what is there, and sends only what changed", async () => {
  const { sent } = renderScreen(<TaxonomiesScreen view="detail" params={{ id: "tax_cat" }} />, as);
  fireEvent.click(await screen.findByText("Cookware"));
  fireEvent.click(
    await screen.findByRole("button", { name: /^Translate “Cookware” into English/ }),
  );
  const dialog = await screen.findByRole("dialog");
  const name = await within(dialog).findByDisplayValue("Pots and pans");
  fireEvent.change(name, { target: { value: "Skillets" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { locale: "en", values: { name: "Skillets" } });
});
