/**
 * Coupon codes: what is sent, what is refused, and what is not offered.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { CouponsScreen } from "../../src/screens/coupons/CouponsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["coupons.*"] };
const list = <CouponsScreen view="list" />;
const detail = (id: string) => <CouponsScreen view="detail" params={{ id }} />;
const editing = (id: string) => <CouponsScreen view="edit" editing params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the list draws the codes and leads to each one", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: "YALDA20" });
  assert.equal(link.getAttribute("href"), "/commerce/coupons/cpn_yalda");
  assert.ok(screen.getByRole("link", { name: "New code" }));
});

test("a refused list is refused, with nothing to create", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New code" }) === null);
});

test("the created filter asks for the days between", async () => {
  const { sent } = renderScreen(list, { ...as, search: "from=2026-12-01&to=2026-12-31" });
  await screen.findByRole("link", { name: "YALDA20" });
  const asked = sent.find(({ method, path }) => method === "GET" && path === "/admin/coupons/");
  assert.equal(asked?.query?.createdFrom, "2026-12-01");
  assert.equal(asked?.query?.createdTo, "2026-12-31");
});

test("a new code sends its rules as written, and a taken code is said beside the code", async () => {
  const { sent, pushed } = renderScreen(<CouponsScreen view="form" />, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                message: "This code is already taken.",
                details: { fields: { code: "This code is already taken." } },
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Code/), { target: { value: "YALDA20" } });
  fireEvent.change(screen.getByLabelText("Rules (JSON)"), {
    target: { value: '[{"type":"PERCENTAGE","config":{"any":1}}]' },
  });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("This code is already taken."));
  assert.deepEqual(pushed, []);
  assert.deepEqual(writes(sent)[0]!.body, {
    code: "YALDA20",
    isActive: true,
    rules: [{ type: "PERCENTAGE", config: { any: 1 } }],
  });
});

test("rules that are not JSON are refused by the form, and nothing is sent", async () => {
  const { sent } = renderScreen(<CouponsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Code/), { target: { value: "NOWRUZ15" } });
  fireEvent.change(screen.getByLabelText("Rules (JSON)"), { target: { value: "ten percent" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() =>
    assert.equal(screen.getByLabelText("Rules (JSON)").getAttribute("aria-invalid"), "true"),
  );
  assert.equal(writes(sent).length, 0);
});

test("a code is made and its page opens", async () => {
  const { pushed } = renderScreen(<CouponsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Code/), { target: { value: "NOWRUZ15" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.match(pushed[0]!, /^\/commerce\/coupons\/cpn_new_/);
});

test("editing sends what changed, and the rules only when they did", async () => {
  const { sent } = renderScreen(editing("cpn_yalda"), as);
  const description = await screen.findByLabelText(/^Text for the buyer/);
  await screen.findByDisplayValue("A night-long offer");
  fireEvent.change(description, { target: { value: "A longer night" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { isActive: true, description: "A longer night" });
});

test("changed rules are sent whole", async () => {
  const { sent } = renderScreen(editing("cpn_yalda"), as);
  await screen.findByDisplayValue("A night-long offer");
  fireEvent.change(screen.getByLabelText("Rules (JSON)"), { target: { value: "[]" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual((writes(sent)[0]!.body as { rules: unknown }).rules, []);
});

test("switching a code off asks first and sends only that", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("YALDA20");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Switch off" }));
  fireEvent.click(await screen.findByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/admin/coupons/cpn_yalda");
  assert.deepEqual(writes(sent)[0]!.body, { isActive: false });
});

test("a code that is off is switched on at once, and cannot be switched off", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("OLDONE");
  assert.ok(screen.queryByRole("menuitem", { name: "Switch off" }) === null);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Switch on" }));
  fireEvent.click(await screen.findByRole("button", { name: "Switch on" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { isActive: true });
});

test("deleting asks for the code before it sends anything", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("OLDONE");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const confirm = await screen.findByRole("button", { name: "Delete forever" });
  assert.equal(writes(sent).length, 0);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "OLDONE" } });
  fireEvent.click(confirm);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.method, "DELETE");
  assert.equal(writes(sent)[0]!.path, "/admin/coupons/cpn_old");
});

test("a code's page says its rules as the server keeps them", async () => {
  renderScreen(detail("cpn_yalda"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "YALDA20" }));
  fireEvent.mouseDown(await screen.findByRole("tab", { name: "Rules" }), { button: 0 });
  assert.ok(await screen.findByText(/PERCENTAGE \{\}/));
});

test("an action is drawn only for whoever may do it", async () => {
  renderScreen(detail("cpn_yalda"), { permissions: ["coupons.view"] });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "YALDA20" }));
  assert.ok(screen.queryByRole("link", { name: "Edit" }) === null);
  assert.ok(screen.queryByRole("button", { name: "Switch off" }) === null);
});

test("the page is drawn in Persian", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "کدهای تخفیف" }));
});
