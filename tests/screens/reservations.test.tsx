/**
 * The holds on pieces: what is left is the server's count, and extending or
 * releasing a hold asks for a reason and is sent once.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { ReservationsScreen } from "../../src/screens/reservations/ReservationsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["order_desk.*"] };
const list = <ReservationsScreen view="list" />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for/ }), { key: "Enter" });
}

test("the list draws each hold, who has it, and asks for the active ones by default", async () => {
  const { sent } = renderScreen(list, as);
  const link = await screen.findByRole("button", { name: /^Linen coat, M/ });
  assert.ok(link);
  assert.ok(screen.getByText("negar@example.test"));
  assert.ok(sent.some(({ path }) => path === "/admin/reservations/"));
});

test("a hold opens as a dialog of what the server says, with its decisions", async () => {
  renderScreen(list, as);
  fireEvent.click(await screen.findByRole("button", { name: /^Linen coat, M/ }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Hold on Linen coat, M"));
  assert.ok(within(dialog).getByText("REF-1048"));
  assert.ok(within(dialog).getByRole("button", { name: "Extend" }));
  assert.ok(within(dialog).getByRole("button", { name: "Release" }));
});

test("extending sends the hours and the reason, and is refused past the bound", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Clay vase");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Extend" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Extend the hold on Clay vase"));
  fireEvent.change(within(dialog).getByLabelText(/^Hours/), { target: { value: "500" } });
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), {
    target: { value: "Pays tomorrow" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("Over the bound."));
  fireEvent.change(within(dialog).getByLabelText(/^Hours/), { target: { value: "24" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.equal(writes(sent)[1]!.path, "/admin/reservations/res_2/extend");
  assert.deepEqual(writes(sent)[1]!.body, { hours: 24, reason: "Pays tomorrow" });
});

test("releasing names the piece and the holder, needs a reason, and is sent once", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Linen coat");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Release" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Release the hold on Linen coat, M by negar@example.test?"));
  fireEvent.change(within(dialog).getByLabelText(/^Reason/), {
    target: { value: "The customer left" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  await waitFor(() => assert.ok(screen.queryByRole("dialog") === null));
  assert.equal(writes(sent).length, 1);
  assert.equal(writes(sent)[0]!.path, "/admin/reservations/res_1/release");
  assert.deepEqual(writes(sent)[0]!.body, { reason: "The customer left" });
});

test("a hold that is over offers neither", async () => {
  renderScreen(list, {
    ...as,
    search: "f.status=released",
  });
  const row = await screen.findByRole("row", { name: /Oak stool/ });
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for/ }), { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Details" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Extend" }) === null);
  assert.ok(screen.queryByRole("menuitem", { name: "Release" }) === null);
});

test("a refused list is refused, with no way to try again", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "رزروها" }));
});
