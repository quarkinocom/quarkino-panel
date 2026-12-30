/**
 * The acting organisation's own people: what is held of them here and never the
 * account behind it, and a name that leads where the operator's menu allows.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { NavigationProvider } from "../../src/lib/navigation/NavigationProvider.tsx";
import { usePersonHref } from "../../src/lib/navigation/usePersonHref.ts";
import { OrdersScreen } from "../../src/screens/orders/OrdersScreen.tsx";
import { PeopleScreen } from "../../src/screens/people/PeopleScreen.tsx";
import { personName, relationName } from "../../src/screens/people/people.ts";
import { renderScreen } from "../support/screen.tsx";

const all = { permissions: ["users.*", "orders.*", "submissions.*", "cases.*", "supervision.*"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

test("somebody without a name is called by what is held here, and never by an id", () => {
  const reading = { words: (key: string) => key, locale: "en", money: String };
  const nobody = { firstName: null, lastName: null, email: null, phone: null };
  const named = (more: object) => personName({ id: "usr_1", ...nobody, ...more } as never, reading);
  assert.equal(named({ firstName: "Ali", email: "a@example.com" }), "Ali");
  assert.equal(named({ email: "a@example.com", phone: "1" }), "a@example.com");
  assert.equal(named({ phone: "1" }), "1");
  assert.equal(named({}), "unnamed");
  assert.equal(relationName({ key: "loyalty.points" } as never, reading), "loyalty.points");
});

test("the list says what is missing here, and searches by the server", async () => {
  const { sent } = renderScreen(<PeopleScreen view="list" />, { ...all, search: "?q=negar" });
  assert.ok((await screen.findAllByText("Negar Rezaei")).length > 0);
  assert.equal(sent.find(({ path }) => path === "/admin/people/")?.query?.q, "negar");
});

test("a person's page has their figures by currency, and leads to their own records", async () => {
  renderScreen(<PeopleScreen view="detail" params={{ id: "usr_negar" }} />, all);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Negar Rezaei" }));
  assert.ok(await screen.findByText(/€86\.00/));
  assert.equal(
    screen.getByRole("link", { name: "Open: Orders" }).getAttribute("href"),
    "/commerce/orders?f.ownerId=usr_negar",
  );
  assert.ok(screen.getByRole("link", { name: "Open: Cases" }));
  assert.equal(screen.queryByText("No address in this organisation’s records"), null);
});

test("nothing held here is said, and somebody else's cases need their own right", async () => {
  renderScreen(<PeopleScreen view="detail" params={{ id: "usr_bare" }} />, {
    permissions: ["users.*", "cases.*"],
  });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Unnamed account" }));
  assert.ok(screen.getByText("No address in this organisation’s records"));
  assert.ok((await screen.findAllByText("loyalty.points")).length > 0);
  assert.equal(screen.queryByRole("link", { name: "Open: Cases" }), null);
});

test("a file asks for a reason only with a personal column in it", async () => {
  const { sent } = renderScreen(<PeopleScreen view="list" />, { ...all, search: "?q=ali" });
  fireEvent.click(await screen.findByRole("button", { name: "Export" }));
  const dialog = await screen.findByRole("dialog");
  const email = await within(dialog).findByLabelText("Email");
  assert.equal(within(dialog).queryByLabelText(/^Reason/), null);
  fireEvent.click(email);
  fireEvent.change(await within(dialog).findByLabelText(/^Reason/), {
    target: { value: "A mail merge" },
  });
  fireEvent.click(within(dialog).getByLabelText("Orders"));
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    definitionKey: "people.of_organization",
    format: "csv",
    columns: ["firstRelationAt", "email"],
    filters: { q: "ali" },
    reason: "A mail merge",
  });
});

test("a list opened from a person says so, and is given back whole", async () => {
  const { sent } = renderScreen(<OrdersScreen view="list" />, {
    ...all,
    search: "?f.ownerId=usr_negar",
  });
  assert.ok(await screen.findByText("Only one person’s records are shown."));
  assert.ok(screen.getByRole("button", { name: "Show everyone’s" }));
  assert.ok(sent.some(({ path, query }) => path === "/admin/orders/" && query?.ownerId));
});

test("a name leads to the page the menu has, or nowhere", () => {
  const Probe = () => <output>{usePersonHref()("usr 1") ?? "nowhere"}</output>;
  const under = (keys: string[]) => {
    const view = renderScreen(
      <NavigationProvider
        sections={[{ key: "people", items: keys.map((key) => ({ key, path: `/${key}` })) }]}
      >
        <Probe />
      </NavigationProvider>,
      all,
    );
    const said = screen.getByRole("status").textContent;
    view.unmount();
    return said;
  };
  assert.equal(under(["people.users", "people.people"]), "/people/users/usr%201");
  assert.equal(under(["people.people"]), "/people/people/usr%201");
  assert.equal(under(["people.roles"]), "nowhere");
});
