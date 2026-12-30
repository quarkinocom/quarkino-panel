/**
 * A tree read one level at a time, a search that waits to be asked, and a form
 * that starts from the place it adds to.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { adoptable } from "../../src/screens/divisions/packs.ts";
import { DivisionsScreen } from "../../src/screens/divisions/DivisionsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const all = { permissions: ["divisions.*"] };
const packs = { permissions: ["divisions.*", "division_packs.*"], search: "tab=packs" };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const node = (name: string) => screen.findByRole("treeitem", { name });
/** The levels the tree asked for, leaving out the counts above it. */
const levels = (sent: readonly RequestSpec[]) =>
  sent.flatMap(({ query }) => (query?.parentId === undefined ? [] : [query.parentId]));
/** Opens it the way a mouse does, by the arrow beside its name. */
const open = async (name: string) =>
  fireEvent.click((await node(name)).querySelector("button") as HTMLButtonElement);

// div_1 is Asia, div_2 Iran, div_3 the province of Tehran and div_4 its city.
const province = { id: "div_3" };

test("the tree reads a level when it is opened, and shows what is chosen", async () => {
  const { sent } = renderScreen(<DivisionsScreen view="tree" />, all);
  assert.ok(await node("Asia"));
  assert.ok(screen.queryByText("Iran") === null);
  assert.deepEqual(levels(sent), [""]);

  await open("Asia");
  fireEvent.click(await node("Iran"));
  assert.deepEqual(levels(sent), ["", "div_1"]);
  const link = await screen.findByRole("link", { name: "Open" });
  assert.equal(link.getAttribute("href"), "/system/divisions/div_2");
  const add = screen.getByRole("link", { name: "Add a child" });
  assert.equal(add.getAttribute("href"), "/system/divisions/new?parent=div_2");
});

test("above the tree each level is counted by the server, and each place says what it is", async () => {
  const { sent } = renderScreen(<DivisionsScreen view="tree" />, all);
  const counts = await screen.findByRole("region", { name: "Places at each level" });
  // The fixture has three countries, four provinces, six cities and no neighbourhood.
  await within(counts).findByText("3");
  for (const [label, value] of [
    ["Countries", "3"],
    ["Provinces", "4"],
    ["Cities", "6"],
    ["Neighbourhoods", "0"],
  ]) {
    assert.ok(within(counts).getByText(label));
    assert.ok(within(counts).getByText(value));
  }
  assert.deepEqual(
    sent.filter(({ query }) => query?.level).map(({ query }) => [query!.level, query!.pageSize]),
    [
      ["COUNTRY", "1"],
      ["PROVINCE", "1"],
      ["CITY", "1"],
      ["NEIGHBOURHOOD", "1"],
    ],
  );

  // A level is said in words beside the name, with a code and what is inside once read.
  await open("Asia");
  const iran = await node("Iran");
  const meta = (one: HTMLElement) =>
    document.getElementById(one.getAttribute("aria-describedby")!)!.textContent;
  assert.equal(meta(iran), "Country · IR · 4 inside");
  // Nothing is in Turkey, as the server counts it: there is no arrow to open.
  assert.equal((await node("Turkey")).getAttribute("aria-expanded"), null);
  assert.equal(meta(await node("Turkey")), "Country · TR");
  // The note is under the tree.
  assert.ok(screen.getByText(/Moving a place takes everything inside it along/));
});

test("the tree's roots are read again on asking, and a child is added under the chosen place", async () => {
  const { sent } = renderScreen(<DivisionsScreen view="tree" />, all);
  await node("Asia");
  assert.ok(screen.queryByRole("link", { name: "Add a child" }) === null);
  fireEvent.click(screen.getByRole("button", { name: "Reload roots" }));
  await waitFor(() => assert.deepEqual(levels(sent), ["", ""]));
  fireEvent.click(await node("Asia"));
  const add = await screen.findByRole("link", { name: "Add a child" });
  assert.equal(add.getAttribute("href"), "/system/divisions/new?parent=div_1");
});

test("a branch that cannot be read says so, and the rest of the tree stays", async () => {
  let fail = true;
  renderScreen(<DivisionsScreen view="tree" />, {
    ...all,
    answer: ({ query }) =>
      fail && query?.parentId === "div_1" ? refusal(500, "INTERNAL", "Not now.") : null,
  });
  await open("Asia");
  const again = await screen.findByRole("treeitem", { name: "Not now. Try again" });
  assert.ok(await node("Asia"));
  fail = false;
  fireEvent.click(again);
  assert.ok(await node("Iran"));
});

test("a search asks nothing until there is something to look for", async () => {
  const { sent } = renderScreen(<DivisionsScreen view="search" />, all);
  assert.ok(await screen.findByText("Type the name of a place"));
  assert.equal(sent.length, 0);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "rey" } });
  assert.ok(await screen.findByText("Asia › Iran › Tehran"));
  assert.equal(sent.at(-1)!.query?.q, "rey");
});

test("a place shows its ancestors and what is inside it", async () => {
  renderScreen(<DivisionsScreen view="detail" params={province} />, all);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Tehran" }));
  const above = screen.getByRole("link", { name: "Iran" });
  assert.equal(above.getAttribute("href"), "/system/divisions/div_2");
  assert.ok(await screen.findByText("Shemiranat"));
  const add = screen.getByRole("link", { name: "Add a child" });
  assert.equal(add.getAttribute("href"), "/system/divisions/new?parent=div_3");
});

test("a new place starts inside the one the address names", async () => {
  const { sent, pushed } = renderScreen(
    <DivisionsScreen view="form" params={{ parent: "div_3" }} />,
    all,
  );
  // A closed combobox holds its choice as the value of its box, not as text.
  assert.ok(await screen.findByDisplayValue(/^Tehran \(Province\)/));
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Rey" } });
  fireEvent.change(screen.getByLabelText(/^Level/), { target: { value: "CITY" } });
  fireEvent.submit(document.querySelector("form")!);
  // There is a Rey in Tehran already, and the field that is wrong says it.
  assert.ok((await screen.findAllByText("This name is already taken here.")).length > 0);
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Pakdasht" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.deepEqual(writes(sent).at(-1)!.body, {
    parentId: "div_3",
    name: "Pakdasht",
    level: "CITY",
    countryCode: null,
    isoCode: null,
    latitude: null,
    longitude: null,
  });
});

test("editing a place keeps what was not touched", async () => {
  const { sent, pushed } = renderScreen(<DivisionsScreen view="edit" params={province} />, all);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Edit Tehran" }));
  fireEvent.change(screen.getByLabelText(/^Base name/), { target: { value: "Greater Tehran" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.deepEqual(pushed, ["/system/divisions/div_3"]));
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Greater Tehran",
    level: "PROVINCE",
    countryCode: null,
    isoCode: "IR-23",
    latitude: 35.69,
    longitude: 51.39,
  });
});

test("a new order is sent whole", async () => {
  const { sent } = renderScreen(<DivisionsScreen view="detail" params={province} />, all);
  fireEvent.click(await screen.findByRole("button", { name: "Reorder" }));
  const dialog = await screen.findByRole("dialog");
  const save = within(dialog).getByRole("button", { name: "Save order" }) as HTMLButtonElement;
  await within(dialog).findByText("Rey");
  assert.equal(save.disabled, true);
  fireEvent.click(within(dialog).getByRole("button", { name: "Move Shemiranat later" }));
  fireEvent.click(save);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    parentId: "div_3",
    orderedIds: ["div_4", "div_6", "div_5", "div_7", "div_8"],
  });
});

test("a place with something inside is not deleted, and the dialog says why", async () => {
  const { pushed } = renderScreen(<DivisionsScreen view="detail" params={{ id: "div_2" }} />, all);
  await screen.findByRole("heading", { level: 1, name: "Iran" });
  fireEvent.keyDown(screen.getByRole("button", { name: "Actions for Iran" }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  assert.ok(await within(dialog).findByText("Something is still inside this place."));
  assert.deepEqual(pushed, []);
});

test("in Persian a seeded continent is named in Persian", async () => {
  renderScreen(<DivisionsScreen view="tree" />, { ...all, locale: "fa" });
  assert.ok(await node("آسیا"));
  assert.equal(screen.queryByText("Asia"), null);
});

test("a place added inside another starts a level below it", async () => {
  renderScreen(<DivisionsScreen view="form" params={{ parent: "div_3" }} />, all);
  await screen.findByDisplayValue(/^Tehran \(Province\)/);
  await waitFor(() =>
    assert.equal((screen.getByLabelText(/^Level/) as HTMLSelectElement).value, "CITY"),
  );
});

test("a place is offered only parents above its own level", async () => {
  renderScreen(<DivisionsScreen view="detail" params={province} />, all);
  await screen.findByRole("heading", { level: 1, name: "Tehran" });
  fireEvent.click(await screen.findByRole("button", { name: "Move" }));
  const dialog = await screen.findByRole("dialog");
  const box = within(dialog).getByRole("combobox");
  fireEvent.focus(box);
  fireEvent.keyDown(box, { key: "ArrowDown" });
  assert.ok(await screen.findByRole("option", { name: /^Iran \(Country\)/ }));
  assert.equal(screen.queryByRole("option", { name: /^Isfahan \(Province\)/ }), null);
  assert.equal(screen.queryByRole("option", { name: /\(City\)/ }), null);
});

test("a retired place is left out of the tree until it is asked for", async () => {
  renderScreen(<DivisionsScreen view="tree" />, all);
  await open("Asia");
  await open("Iran");
  await open("Tehran");
  assert.ok(await node("Rey"));
  assert.equal(screen.queryByRole("treeitem", { name: "Old Shahriar" }), null);
  fireEvent.click(screen.getByRole("button", { name: "Show retired" }));
  const old = await node("Old Shahriar");
  assert.match(
    document.getElementById(old.getAttribute("aria-describedby")!)!.textContent!,
    /Retired$/,
  );
});

const actOn = async (name: string, act: string) => {
  fireEvent.keyDown(await screen.findByRole("button", { name: `Actions for ${name}` }), {
    key: "Enter",
  });
  fireEvent.click(await screen.findByRole("menuitem", { name: act }));
};

test("a place a promotion names is retired instead, with the promotion one press away", async () => {
  const { sent } = renderScreen(<DivisionsScreen view="detail" params={{ id: "div_6" }} />, {
    permissions: ["divisions.*", "coupons.*"],
  });
  await actOn("Rey", "Delete");
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" }),
  );
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText(/^These published promotions are limited to this place/));
  assert.equal(
    within(dialog).getByRole("link", { name: "Open Yalda sale" }).getAttribute("href"),
    "/commerce/coupons/promotions/rb_1",
  );
  fireEvent.click(within(dialog).getByRole("button", { name: "Retire" }));
  await waitFor(() => assert.equal(writes(sent).at(-1)!.method, "PATCH"));
  assert.deepEqual(writes(sent).at(-1)!.body, { isActive: false });
  assert.ok((await screen.findAllByText("Retired")).length > 0);
});

test("a retired place is restored, and nothing else of it is touched", async () => {
  const { sent } = renderScreen(<DivisionsScreen view="detail" params={{ id: "div_8" }} />, all);
  await actOn("Old Shahriar", "Restore");
  const confirm = screen.queryByRole("alertdialog");
  if (confirm) fireEvent.click(within(confirm).getByRole("button", { name: "Restore" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { isActive: true });
});

test("how far an address goes is said over the tree, with the way to change it", async () => {
  renderScreen(<DivisionsScreen view="tree" />, {
    permissions: ["divisions.*", "settings.*"],
  });
  assert.ok(await screen.findByText("Address depth"));
  assert.equal(
    screen.getByRole("link", { name: "Change in Settings" }).getAttribute("href"),
    "/system/settings/keys?q=address_division",
  );
});

test("a pack that is updated is followed until its job ends", async () => {
  const { sent } = renderScreen(<DivisionsScreen view="tree" />, packs);
  assert.ok(await screen.findByText("2026.9.1; 2026.12.23 is ready"));
  fireEvent.click(screen.getByRole("button", { name: "Update: Iran: provinces and cities" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("New places are added."));
  fireEvent.click(within(dialog).getByRole("button", { name: "Update" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/division-packs/ir/install");
  // Its job is asked about, and the card then says the version it has now.
  await waitFor(() => assert.equal(screen.queryByText("2026.9.1; 2026.12.23 is ready"), null));
  await waitFor(() => assert.equal(screen.queryByText("Installing…"), null), { timeout: 5000 });
  assert.equal(screen.queryByRole("button", { name: "Update: Iran: provinces and cities" }), null);
});

test("places of a file that stood in the way are listed, and taken over on asking", async () => {
  const { sent } = renderScreen(<DivisionsScreen view="tree" />, packs);
  fireEvent.click(
    await screen.findByRole("button", { name: "See the conflicts: Iran: Tehran neighbourhoods" }),
  );
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("2 places are already there"));
  assert.equal(within(dialog).getAllByText("From a spreadsheet").length, 2);
  fireEvent.click(within(dialog).getByRole("button", { name: "Take them over" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.query, { adopt: "true" });
});

test("an uninstall says what it would do first, and a refusal is the server's", async () => {
  const { sent } = renderScreen(<DivisionsScreen view="tree" />, packs);
  fireEvent.click(
    await screen.findByRole("button", { name: "Uninstall: Iran: Tehran neighbourhoods" }),
  );
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(await within(dialog).findByText("124 places are deleted"));
  assert.ok(within(dialog).getByText("9 named by an address"));
  assert.equal(within(dialog).queryByText(/your own places are inside/), null);
  fireEvent.click(within(dialog).getByRole("button", { name: "Uninstall" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.equal(writes(sent)[1]!.query?.dryRun, undefined);
});

test("another pack's places are not taken over", () => {
  const held = (heldBy: string) => ({ key: "k", name: "n", level: "CITY", heldBy });
  assert.equal(adoptable([held("custom:a"), held("custom:b")]), true);
  assert.equal(adoptable([held("custom:a"), held("ir:b")]), false);
  assert.equal(adoptable([]), false);
});
