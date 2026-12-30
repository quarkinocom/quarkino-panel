/**
 * A list the panel reads whole: its search, its filters, the switch in a row,
 * and a write that works for some and not for others.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { FeaturesScreen } from "../../src/screens/features/FeaturesScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

const all = { permissions: ["features.*"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
/** A row found by its key, which only its own code cell says. */
const rowOf = (key: string) => screen.getByText(key, { exact: true }).closest("tr")!;
const switchOf = (name: string) => screen.findByRole("switch", { name: `${name}: On` });

test("a search looks through every feature without asking the server again", async () => {
  const { sent } = renderScreen(<FeaturesScreen />, all);
  await screen.findByText("Reviews");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "coup" } });
  await waitFor(() => assert.ok(screen.queryByText("Reviews") === null));
  assert.ok(screen.getByText("Coupons"));
  assert.equal(sent.length, 1);
});

test("the switch asks first, and moves once the server has", async () => {
  const { sent } = renderScreen(<FeaturesScreen />, all);
  fireEvent.click(await switchOf("Reviews"));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Switch “Reviews” off?"));
  assert.deepEqual(writes(sent), []);
  fireEvent.click(within(dialog).getByRole("button", { name: "Switch off" }));
  await waitFor(async () =>
    assert.equal((await switchOf("Reviews")).getAttribute("aria-checked"), "false"),
  );
  const [saved] = writes(sent);
  assert.equal(`${saved!.method} ${saved!.path}`, "PATCH /admin/features/reviews");
  assert.deepEqual(saved!.body, { enabled: false });
});

test("a feature something else needs, or a core one, does not switch off, and says why", async () => {
  const { sent } = renderScreen(<FeaturesScreen />, all);
  const reason = (one: HTMLElement) =>
    document.getElementById(one.getAttribute("aria-describedby") ?? "")?.textContent;
  // Drawn on at full strength, read-only rather than faded, and still reachable.
  const catalogue = (await switchOf("Catalogue")) as HTMLButtonElement;
  assert.equal(catalogue.disabled, false);
  assert.equal(catalogue.getAttribute("aria-readonly"), "true");
  assert.equal(reason(catalogue), "Other features need it");
  const settings = (await switchOf("Settings")) as HTMLButtonElement;
  assert.equal(settings.getAttribute("aria-readonly"), "true");
  assert.equal(reason(settings), "Core; cannot be switched off");
  fireEvent.click(settings);
  assert.equal(settings.getAttribute("aria-checked"), "true");
  assert.equal(screen.queryByRole("alertdialog"), null);
  assert.deepEqual(writes(sent), []);
  const checkout = (await switchOf("Checkout and orders")) as HTMLButtonElement;
  assert.equal(checkout.disabled, false);
  assert.equal(checkout.getAttribute("aria-readonly"), null);
});

test("a feature's group is a tinted chip: the core in the brand's tint", async () => {
  renderScreen(<FeaturesScreen />, all);
  const row = await screen.findByRole("row", { name: /Settings/ });
  const chip = within(row).getByText("Core").closest("span[class*='rounded-chip']");
  assert.ok(chip?.className.includes("bg-primary-subtle"));
});

test("who may only read sees the state and no way to change it", async () => {
  renderScreen(<FeaturesScreen />, { permissions: ["features.list"] });
  assert.equal(((await switchOf("Reviews")) as HTMLButtonElement).disabled, true);
  assert.ok(screen.queryByRole("button", { name: "Switch several at once" }) === null);
});

test("several at once sends what changed and names what was refused", async () => {
  const { sent } = renderScreen(<FeaturesScreen />, all);
  fireEvent.click(await screen.findByRole("button", { name: "Switch several at once" }));
  const dialog = await screen.findByRole("dialog");
  // Checkout still needs shipping, so one of these works and the other does not.
  fireEvent.click(await within(dialog).findByRole("checkbox", { name: /^Shipping/ }));
  fireEvent.click(within(dialog).getByRole("checkbox", { name: /^SMS/ }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Apply the changes" }));
  const alert = await within(dialog).findByRole("alert");
  assert.ok(within(alert).getByText("Shipping"));
  // The server's sentence, and what is in the way by its name rather than its key.
  assert.ok(within(alert).getByText("Disable these first: checkout."));
  assert.ok(within(alert).getByText("Checkout and orders"));
  assert.ok(within(alert).queryByText("SMS") === null);
  assert.deepEqual(writes(sent)[0]!.body, { features: { shipping: false, sms: true } });
});

test("in Persian, the features and their groups are named, and one the panel does not know keeps the server's name", async () => {
  renderScreen(<FeaturesScreen />, { ...all, locale: "fa" });
  assert.ok(await screen.findByText("نظرها"));
  assert.ok(screen.getAllByText("فروشگاه").length > 0);
  assert.ok(screen.queryByText("Reviews") === null);
  assert.ok(screen.queryByText("commerce") === null);
  // The server's own words for a feature it added after this panel was built.
  assert.ok(screen.getByText("SMS"));
});

test("ticked rows are switched on together, in the one write the dialog sends", async () => {
  const { sent } = renderScreen(<FeaturesScreen />, all);
  await switchOf("Reviews");
  const sms = rowOf("sms");
  fireEvent.click(within(sms).getByRole("checkbox"));
  fireEvent.click(await screen.findByRole("button", { name: "Switch the selected on" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { features: { sms: true } });
});

test("switching ticked rows off asks first, and keeps ticked the one the server refused", async () => {
  const { sent } = renderScreen(<FeaturesScreen />, all);
  // Checkout still needs shipping, so the server says no to it alone.
  await switchOf("Reviews");
  const shipping = rowOf("shipping");
  fireEvent.click(within(shipping).getByRole("checkbox"));
  fireEvent.click(await screen.findByRole("button", { name: "Switch the selected off" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.equal(writes(sent).length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Switch the selected off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { features: { shipping: false } });
  await waitFor(() =>
    assert.equal(
      within(rowOf("shipping")).getByRole("checkbox").getAttribute("aria-checked"),
      "true",
    ),
  );
});

test("a switch that needs an account leads to where it is entered", async () => {
  const { pushed } = renderScreen(<FeaturesScreen />, all);
  await switchOf("Reviews");
  const follow = async (key: string, name: string) => {
    const menu = within(rowOf(key))
      .getAllByRole("button")
      .find((one) => one.getAttribute("aria-haspopup"))!;
    fireEvent.keyDown(menu, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name }));
  };
  await follow("content_automation", "Assistant’s model vendors");
  await follow("chat_notifications", "Where its account is entered");
  assert.deepEqual(pushed, ["/system/assistant", "/system/notifications/bots"]);
});
