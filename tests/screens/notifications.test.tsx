/**
 * Notifications: a secret that never comes back, a test that says who gets it and
 * goes out once, and what each route, text and reminder sends.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { NotificationsScreen } from "../../src/screens/notifications/NotificationsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["notifications.*"] };
const list = <NotificationsScreen view="channels" />;
const channel = (id: string) => <NotificationsScreen view="channel" params={{ id }} />;
const editing = (id: string) => <NotificationsScreen view="channelEdit" params={{ id }} />;
const event = (key = "order.placed") => <NotificationsScreen view="event" params={{ key }} />;
const template = (channelKind: string) => (
  <NotificationsScreen
    view="template"
    params={{ key: "order.placed", channelKind, audience: "USER", locale: "en" }}
  />
);
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;
const submit = (within: ParentNode = document) => fireEvent.submit(within.querySelector("form")!);

async function openMenuOf(row: HTMLElement) {
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}
async function chooseIn(row: RegExp, action: string) {
  await openMenuOf(await screen.findByRole("row", { name: row }));
  fireEvent.click(await screen.findByRole("menuitem", { name: action }));
}

/* ---- Channels ------------------------------------------------------------ */

test("the list draws the channels, and each leads to its own page", async () => {
  renderScreen(list, as);
  const link = await screen.findByRole("link", { name: /^Pattern SMS/ });
  assert.equal(link.getAttribute("href"), "/system/notifications/channels/ntc_sms");
  assert.ok(within(screen.getByRole("row", { name: /International SMS/ })).getByText("Failing"));
});

test("a refused list is refused, with nothing to create", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("link", { name: "New channel" }) === null);
});

test("a secret is only said to be there, even if the answer held it", async () => {
  renderScreen(channel("ntc_mail"), {
    ...as,
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/notifications/channels/ntc_mail"
        ? {
            ok: true,
            status: 200,
            body: {
              id: "ntc_mail",
              name: "Main email",
              type: "EMAIL_SMTP",
              kind: "email",
              isActive: true,
              isDefault: true,
              config: { host: "smtp.example.test", pass: "hunter2", hasPass: true, odd: "leak" },
              configFields: [{ name: "host" }, { name: "pass", secret: true }],
            },
          }
        : null,
  });
  assert.ok(await screen.findByText("smtp.example.test"));
  assert.ok(screen.getByText("Stored"));
  assert.ok(screen.queryByText("hunter2") === null);
  assert.ok(screen.queryByText("leak") === null);
});

test("a test names who gets it, goes out once, and then offers no second one", async () => {
  const { sent } = renderScreen(channel("ntc_sms"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Send a test" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText(/op@example\.test/));
  assert.equal(writes(sent).length, 0);
  const send = within(dialog).getByRole("button", { name: "Send to me" });
  fireEvent.click(send);
  fireEvent.click(send);
  assert.ok(await within(dialog).findByText("Test sent"));
  assert.deepEqual(writes(sent).map(call), ["POST /admin/notifications/channels/ntc_sms/test"]);
  assert.ok(within(dialog).queryByRole("button", { name: "Send to me" }) === null);
});

test("a test that did not arrive is not called sent, though the answer is 200", async () => {
  renderScreen(channel("ntc_world"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Send a test" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Send to me" }));
  assert.ok(await within(dialog).findByText("Not sent"));
  assert.ok(within(dialog).getByText("The provider refused the key or the password."));
  assert.ok(screen.queryByText("Test sent") === null);
});

test("a test nobody heard the end of may have gone out, and is not offered again", async () => {
  renderScreen(channel("ntc_sms"), {
    ...as,
    answer: ({ method }) => (method === "POST" ? refusal(503, "UNAVAILABLE", "Down.") : null),
  });
  fireEvent.click(await screen.findByRole("button", { name: "Send a test" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Send to me" }));
  assert.ok(await within(dialog).findByText("It may have been sent"));
  assert.ok(within(dialog).queryByRole("button", { name: "Send to me" }) === null);
});

test("a changed name goes alone: the password there is stays", async () => {
  const { sent, pushed } = renderScreen(editing("ntc_mail"), as);
  const name = await screen.findByLabelText(/^Name/);
  const password = screen.getByLabelText(/^Password/) as HTMLInputElement;
  assert.equal(password.value, "");
  fireEvent.change(name, { target: { value: "Shop email" } });
  submit();
  await waitFor(() => assert.deepEqual(pushed, ["/system/notifications/channels/ntc_mail"]));
  assert.deepEqual(writes(sent)[0]!.body, { name: "Shop email" });
});

test("a new host is refused without the password, and the form stays", async () => {
  const { sent, pushed } = renderScreen(editing("ntc_mail"), as);
  fireEvent.change(await screen.findByLabelText(/^Host/), { target: { value: "other.test" } });
  submit();
  assert.ok(await screen.findByText("Enter the password again for the new host."));
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Main email",
    config: { host: "other.test", port: 587, user: "mailer", from: "shop@example.test" },
  });
  assert.deepEqual(pushed, []);
});

test("a new channel asks for what its provider declares", async () => {
  const { sent } = renderScreen(<NotificationsScreen view="channelNew" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Second email" } });
  fireEvent.change(screen.getByLabelText(/^Host/), { target: { value: "a.test" } });
  fireEvent.change(screen.getByLabelText(/^Port/), { target: { value: "25" } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "s3cret " } });
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    type: "EMAIL_SMTP",
    name: "Second email",
    config: { host: "a.test", port: 25, pass: "s3cret " },
    isActive: true,
    isDefault: false,
  });
});

test("deleting a channel asks for its name, and says why a default one stays", async () => {
  const { sent } = renderScreen(list, as);
  await chooseIn(/Main email/, "Delete");
  const dialog = await screen.findByRole("alertdialog");
  const erase = within(dialog).getByRole("button", { name: "Delete" }) as HTMLButtonElement;
  assert.equal(erase.disabled, true);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "Main email" } });
  fireEvent.click(erase);
  assert.ok(await screen.findByText("Make another channel the default first."));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/notifications/channels/ntc_mail");
});

test("somebody who may only look is offered no change and no test", async () => {
  renderScreen(channel("ntc_sms"), { permissions: ["notifications.list", "notifications.view"] });
  await screen.findByRole("heading", { level: 1, name: "Pattern SMS" });
  assert.ok(screen.queryByRole("button", { name: "Send a test" }) === null);
  assert.ok(screen.queryByRole("link", { name: "Edit" }) === null);
});

/* ---- Events -------------------------------------------------------------- */

test("the events of every group are drawn, with what their group says", async () => {
  renderScreen(<NotificationsScreen view="events" />, as);
  const code = await screen.findByRole("row", { name: /Sign-in code/ });
  assert.ok(within(code).getByText("Mandatory"));
  const link = within(code).getByRole("link", { name: /^Sign-in code/ });
  assert.equal(link.getAttribute("href"), "/system/notifications/events/auth.otp");
  assert.ok(screen.getByRole("row", { name: /Order placed/ }));
});

test("switching an event off asks for its key", async () => {
  const { sent } = renderScreen(<NotificationsScreen view="events" />, as);
  await chooseIn(/Sign-in code/, "Switch the event off");
  const dialog = await screen.findByRole("alertdialog");
  const off = within(dialog).getByRole("button", { name: "Switch off" }) as HTMLButtonElement;
  assert.equal(off.disabled, true);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "auth.otp" } });
  fireEvent.click(off);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/notifications/events/auth.otp");
  assert.deepEqual(writes(sent)[0]!.body, { isEnabled: false });
});

test("a route’s step is changed where it stands, and the primary is not removed", async () => {
  const { sent } = renderScreen(event(), as);
  await openMenuOf(await screen.findByRole("row", { name: /Pattern SMS/ }));
  assert.ok(await screen.findByRole("menuitem", { name: "Route settings" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Remove step" }) === null);
  fireEvent.click(screen.getByRole("menuitem", { name: "Route settings" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByRole("option", { name: "International SMS" });
  fireEvent.change(within(dialog).getByLabelText(/^Channel/), { target: { value: "any" } });
  submit(dialog);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(
    call(writes(sent)[0]!),
    "PATCH /admin/notifications/events/order.placed/channels/sms",
  );
  assert.deepEqual(writes(sent)[0]!.body, {
    audience: "USER",
    position: 0,
    isEnabled: true,
    channelId: null,
  });
});

test("a fallback is removed by its own id", async () => {
  const { sent } = renderScreen(event(), as);
  await chooseIn(/International SMS/, "Remove step");
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(
    call(writes(sent)[0]!),
    "DELETE /admin/notifications/events/order.placed/route-steps/nrs_second",
  );
});

test("the order of a route is sent whole", async () => {
  const { sent } = renderScreen(event(), as);
  await screen.findByRole("row", { name: /International SMS/ });
  fireEvent.click(await screen.findByRole("button", { name: "Order" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getAllByRole("button", { name: /later/i })[0]!);
  fireEvent.click(within(dialog).getByRole("button", { name: "Save order" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    audience: "USER",
    stepIds: ["nrs_second", "nrs_first"],
  });
});

/* ---- Texts --------------------------------------------------------------- */

test("a variable the event does not have is refused on the body", async () => {
  const { sent } = renderScreen(template("email"), as);
  fireEvent.change(await screen.findByLabelText(/^Body/), {
    target: { value: "Hi {{discountCode}}" },
  });
  submit();
  assert.ok(await screen.findByText("{{discountCode}} is not declared."));
  assert.deepEqual(writes(sent)[0]!.body, {
    audience: "USER",
    locale: "en",
    subject: "Order {{orderNumber}}",
    body: "Hi {{discountCode}}",
  });
});

test("a preview is of what is written, and sends nothing to anybody", async () => {
  const { sent } = renderScreen(template("sms"), as);
  fireEvent.change(await screen.findByLabelText(/^Body/), {
    target: { value: "Order {{orderNumber}} is yours." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Preview" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Order QK-10482 is yours."));
  assert.deepEqual(writes(sent).map(call), [
    "POST /admin/notifications/events/order.placed/templates/sms/preview",
  ]);
});

test("a saved text goes to the operator alone, and a skipped one is said", async () => {
  const { sent } = renderScreen(template("sms"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Send me the saved text" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText(/op@example\.test/));
  fireEvent.click(within(dialog).getByRole("button", { name: "Send to me" }));
  assert.ok(await within(dialog).findByText("Your account has no verified phone number."));
  assert.deepEqual(writes(sent)[0]!.body, { audience: "USER", locale: "en" });
});

/* ---- Reminders ----------------------------------------------------------- */

test("a reminder sends its times as minutes", async () => {
  const { sent } = renderScreen(
    <NotificationsScreen view="reminder" params={{ key: "order.unpaid" }} />,
    as,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Set up" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^Most per scan/), { target: { value: "50" } });
  submit(dialog);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    isEnabled: true,
    offsetsMinutes: [60, 1440],
    batchLimit: 50,
  });
});

test("one that keeps its own timing is sent none", async () => {
  const { sent } = renderScreen(
    <NotificationsScreen view="reminder" params={{ key: "reservation.expiring" }} />,
    as,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Set up" }));
  submit(await screen.findByRole("dialog"));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { isEnabled: false, batchLimit: 100 });
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "اعلان‌ها · کانال‌ها" }));
});
