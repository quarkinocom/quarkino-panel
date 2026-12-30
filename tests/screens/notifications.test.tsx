/**
 * Notifications: a secret that never comes back, a test that says who gets it and
 * goes out once, and what each route, text and reminder sends.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { configFrom } from "../../src/screens/notifications/channel-form.ts";
import type { Channel } from "../../src/screens/notifications/notifications.ts";
import { NotificationsScreen } from "../../src/screens/notifications/NotificationsScreen.tsx";
// The screen loads its forms and dialogs when drawn. Loaded here first, so a test waits on
// the server's answer and not on the module being compiled.
import "../../src/screens/notifications/channel-pages.tsx";
import "../../src/screens/notifications/Template.tsx";
import "../../src/screens/notifications/BindPatternDialog.tsx";
import "../../src/screens/notifications/DeliveryDialog.tsx";
import "../../src/screens/notifications/OrderDialog.tsx";
import "../../src/screens/notifications/PreviewDialog.tsx";
import "../../src/screens/notifications/trial-dialogs.tsx";
import "../../src/screens/notifications/typed-dialogs.tsx";
import "../../src/screens/notifications/bot-dialogs.tsx";
import "../../src/screens/notifications/RecheckDialog.tsx";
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
              config: {
                host: "smtp.example.test",
                password: "hunter2",
                hasPassword: true,
                odd: "leak",
              },
              configFields: [{ name: "host" }, { name: "password", secret: true }],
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
  // On the two fields it is about, not only above the form.
  await waitFor(() =>
    assert.equal(screen.getByLabelText(/^Password/).getAttribute("aria-invalid"), "true"),
  );
  assert.equal(screen.getByLabelText(/^Host/).getAttribute("aria-invalid"), "true");
  assert.deepEqual(writes(sent)[0]!.body, {
    name: "Main email",
    // The rest of the connection stays as the server has it.
    config: { host: "other.test" },
  });
  assert.deepEqual(pushed, []);
});

test("moving a channel elsewhere asks for its secret again before the server does", async () => {
  renderScreen(editing("ntc_mail"), as);
  const host = await screen.findByLabelText(/^Host/);
  // The fields the password is tied to say so, and the side says why.
  assert.ok(
    screen.getAllByText(/If you change this, enter the stored secret again too/).length >= 2,
  );
  assert.ok(screen.getByText(/^The stored secret only works where the channel points now/));
  fireEvent.change(host, { target: { value: "other.test" } });
  assert.ok(
    await screen.findByText(
      "You changed where the channel points. Enter these again before saving: Password.",
    ),
  );
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "s3cret" } });
  await waitFor(() =>
    assert.ok(screen.queryByText(/^You changed where the channel points/) === null),
  );
});

test("a channel whose secret is tied to nothing says nothing of it", async () => {
  renderScreen(editing("ntc_sms"), as);
  await screen.findByLabelText(/^Name/);
  assert.ok(screen.queryByText("Why the password again?") === null);
  assert.ok(screen.queryByText(/If you change this, enter the stored secret again/) === null);
});

test("a field that was emptied is cleared, and goes alone", async () => {
  const { sent } = renderScreen(editing("ntc_mail"), as);
  fireEvent.change(await screen.findByLabelText(/^Reply to/), { target: { value: "" } });
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { name: "Main email", config: { replyTo: null } });
});

test("an emptied field with a format is cleared too, and one never set is not sent", () => {
  const stored = {
    type: "SMS_IPPANEL",
    config: { fromNumber: "+98100", currencyCode: "IRR", pricePerMessageMinor: null },
  } as unknown as Channel;
  const declared = [
    { name: "fromNumber", type: "string", required: true },
    { name: "pricePerMessageMinor", type: "number", required: false },
    { name: "currencyCode", type: "string", required: false },
  ] as Channel["configFields"];
  assert.deepEqual(
    configFrom(
      declared,
      { fromNumber: "+98100", currencyCode: "", pricePerMessageMinor: "" },
      stored,
    ),
    { fromNumber: "+98100", currencyCode: null },
  );
});

test("the channels lead to the reminders and to the delivery log", async () => {
  renderScreen(list, as);
  await screen.findByRole("link", { name: /^Pattern SMS/ });
  const to = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
  assert.equal(to("Reminders"), "/system/notifications/reminders");
  assert.equal(to("Delivery log"), "/system/notifications/deliveries");
});

test("a new channel asks for what its provider declares", async () => {
  const { sent } = renderScreen(<NotificationsScreen view="channelNew" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Second email" } });
  // The providers are read from the server, and nothing the panel keeps.
  assert.ok(sent.some(({ path }) => path === "/admin/notifications/providers/"));
  fireEvent.change(screen.getByLabelText(/^Host/), { target: { value: "a.test" } });
  fireEvent.change(screen.getByLabelText(/^Port/), { target: { value: "25" } });
  fireEvent.change(screen.getByLabelText(/^Username/), { target: { value: "shop" } });
  fireEvent.change(screen.getByLabelText(/^From address/), { target: { value: "s@a.test" } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "s3cret " } });
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    type: "EMAIL_SMTP",
    name: "Second email",
    config: {
      host: "a.test",
      port: 25,
      user: "shop",
      password: "s3cret ",
      fromEmail: "s@a.test",
    },
    isActive: true,
    isDefault: false,
  });
});

test("a created channel is not made twice while its page is on the way", async () => {
  const { sent, pushed } = renderScreen(<NotificationsScreen view="channelNew" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Second email" } });
  fireEvent.change(screen.getByLabelText(/^Host/), { target: { value: "a.test" } });
  fireEvent.change(screen.getByLabelText(/^Port/), { target: { value: "25" } });
  fireEvent.change(screen.getByLabelText(/^Username/), { target: { value: "shop" } });
  fireEvent.change(screen.getByLabelText(/^From address/), { target: { value: "s@a.test" } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "s3cret" } });
  submit();
  await waitFor(() => assert.equal(pushed.length, 1));
  // The test's address never moves, as a slow next page does not: the form is held.
  await waitFor(() =>
    assert.equal(
      (screen.getByRole("button", { name: "Create channel" }) as HTMLButtonElement).disabled,
      true,
    ),
  );
  assert.equal((screen.getByLabelText(/^Name/) as HTMLInputElement).disabled, true);
  submit();
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(writes(sent).length, 1);
});

test("every provider is offered by name, and nothing asks for JSON", async () => {
  renderScreen(<NotificationsScreen view="channelNew" />, as);
  const provider = (await screen.findByLabelText(/^Provider/)) as HTMLSelectElement;
  const names = [...provider.options].map(({ textContent }) => textContent);
  assert.deepEqual(names, [
    "Email (SMTP)",
    "SMS (IPPanel)",
    "SMS (Twilio)",
    // One the core has no name for is offered by its code.
    "SMS_EXAMPLE",
    "Browser notifications (Web Push)",
    "Phone app notifications (Firebase)",
    "Messenger bot (Telegram or Bale)",
    "In-app inbox",
  ]);
  assert.ok(screen.queryByText(/JSON/) === null);
  assert.ok(screen.queryByText("Another provider") === null);
});

test("a provider with no channel yet still has its form, and what the server fills is not asked", async () => {
  const { sent, pushed } = renderScreen(<NotificationsScreen view="channelNew" />, as);
  fireEvent.change(await screen.findByLabelText(/^Provider/), {
    target: { value: "CHAT_BOT_API" },
  });
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Shop bot" } });
  assert.ok(screen.queryByLabelText(/^Webhook/) === null);
  fireEvent.change(screen.getByLabelText(/^Messenger/), { target: { value: "bale" } });
  const token = screen.getByLabelText(/^Bot token/) as HTMLInputElement;
  assert.equal(token.type, "password");
  fireEvent.change(token, { target: { value: "123:abc" } });
  submit();
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    type: "CHAT_BOT_API",
    name: "Shop bot",
    config: { dialect: "bale", token: "123:abc" },
    isActive: true,
    isDefault: false,
  });
  assert.match(pushed[0]!, /^\/system\/notifications\/channels\/ntc_new_\d+(\?|$)/);
});

test("a value of the wrong shape is said in place, and nothing goes", async () => {
  const { sent } = renderScreen(<NotificationsScreen view="channelNew" />, as);
  fireEvent.change(await screen.findByLabelText(/^Provider/), {
    target: { value: "SMS_TWILIO" },
  });
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "World SMS" } });
  const sid = screen.getByLabelText(/^Account SID/);
  fireEvent.change(sid, { target: { value: "not-a-sid" } });
  fireEvent.change(screen.getByLabelText(/^Auth token/), { target: { value: "t" } });
  fireEvent.change(screen.getByLabelText(/^Sender number/), { target: { value: "+15550100" } });
  submit();
  await waitFor(() => assert.equal(sid.getAttribute("aria-invalid"), "true"));
  // In the words of the shape it asks for, not only "the wrong format".
  assert.ok(screen.getAllByText("AC followed by 32 letters and digits (0–9, a–f).").length > 0);
  assert.equal(writes(sent).length, 0);
});

test("a module's own provider is drawn from what it declares, by its fields' names", async () => {
  const { sent } = renderScreen(<NotificationsScreen view="channelNew" />, as);
  fireEvent.change(await screen.findByLabelText(/^Provider/), { target: { value: "SMS_EXAMPLE" } });
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Plugin SMS" } });
  const key = screen.getByLabelText(/^API key/) as HTMLInputElement;
  assert.equal(key.type, "password");
  fireEvent.change(key, { target: { value: "k-1" } });
  fireEvent.change(screen.getByLabelText(/^Sender line/), { target: { value: "+4470" } });
  const region = screen.getByLabelText(/^Region/) as HTMLSelectElement;
  assert.deepEqual([...region.options].map(({ value }) => value).filter(Boolean), ["eu", "asia"]);
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    type: "SMS_EXAMPLE",
    name: "Plugin SMS",
    config: { apiKey: "k-1", senderLine: "+4470" },
    isActive: true,
    isDefault: false,
  });
});

test("the providers that cannot be read are said so, with a way to ask again", async () => {
  renderScreen(<NotificationsScreen view="channelNew" />, {
    ...as,
    answer: ({ path }) =>
      path === "/admin/notifications/providers/"
        ? refusal(503, "UNAVAILABLE", "The list is not there.")
        : null,
  });
  assert.ok(await screen.findByText("The list is not there."));
  assert.ok(screen.queryByLabelText(/^Provider/) === null);
});

test("with no provider at all, there is nothing to choose and it says why", async () => {
  renderScreen(<NotificationsScreen view="channelNew" />, {
    ...as,
    answer: ({ path }) =>
      path === "/admin/notifications/providers/"
        ? { ok: true, status: 200, body: { channels: [] } }
        : null,
  });
  assert.ok(await screen.findByText("No provider is available"));
});

test("a key file's private key keeps its lines", async () => {
  const { sent } = renderScreen(<NotificationsScreen view="channelNew" />, as);
  fireEvent.change(await screen.findByLabelText(/^Provider/), { target: { value: "PUSH_FCM" } });
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "App" } });
  fireEvent.change(screen.getByLabelText(/^Project id/), { target: { value: "shop-app-1" } });
  fireEvent.change(screen.getByLabelText(/^Service account email/), {
    target: { value: "push@shop-app-1.iam.gserviceaccount.com" },
  });
  const key = screen.getByLabelText(/^Private key/);
  assert.equal(key.tagName, "TEXTAREA");
  fireEvent.change(key, { target: { value: "-----BEGIN-----\nabc\n-----END-----" } });
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as { config: Record<string, unknown> };
  assert.equal(body.config.privateKey, "-----BEGIN-----\nabc\n-----END-----");
});

test("the currency of a price is held to its shape, and the rest stays as the server has it", async () => {
  const { sent } = renderScreen(editing("ntc_sms"), as);
  const currency = (await screen.findByLabelText(/^Currency/)) as HTMLInputElement;
  assert.equal(currency.value, "IRR");
  fireEvent.change(currency, { target: { value: "usd" } });
  submit();
  await waitFor(() => assert.equal(currency.getAttribute("aria-invalid"), "true"));
  assert.equal(writes(sent).length, 0);
  fireEvent.change(currency, { target: { value: "USD" } });
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { name: "Pattern SMS", config: { currencyCode: "USD" } });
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

test("an event's group is said in the core's own words", async () => {
  renderScreen(event("auth.otp"), as);
  assert.ok(await screen.findByText("Account security"));
  assert.ok(screen.queryByText("account_security") === null);
});

test("the events of every group are drawn, with what their group says", async () => {
  renderScreen(<NotificationsScreen view="events" />, as);
  const code = await screen.findByRole("row", { name: /Sign-in code/ });
  assert.ok(within(code).getByText("Mandatory"));
  const link = within(code).getByRole("link", { name: /^Sign-in code/ });
  assert.equal(link.getAttribute("href"), "/system/notifications/events/auth.otp");
  assert.ok(screen.getByRole("row", { name: /Order placed/ }));
});

test("the events are paged by the event, though the server pages its groups", async () => {
  const { sent } = renderScreen(<NotificationsScreen view="events" />, {
    ...as,
    search: "?pageSize=10&page=2",
    answer: ({ path }) =>
      path === "/admin/notifications/events/"
        ? {
            ok: true,
            status: 200,
            body: {
              groups: [
                {
                  key: "marketing",
                  label: "Offers",
                  description: "",
                  mandatory: false,
                  marketing: true,
                  events: Array.from({ length: 12 }, (_, index) => ({
                    key: `offer.${index + 1}`,
                    label: `Offer number ${index + 1}`,
                    isEnabled: true,
                    channels: [],
                    variables: [],
                  })),
                },
              ],
              total: 1,
              page: 1,
              pageSize: 100,
            },
          }
        : null,
  });
  assert.ok(await screen.findByRole("row", { name: /Offer number 11/ }));
  assert.ok(screen.getByRole("row", { name: /Offer number 12/ }));
  assert.ok(screen.queryByRole("row", { name: /Offer number 10/ }) === null);
  assert.equal(sent.length, 1);
});

test("a route no active channel can carry says so under its name", async () => {
  renderScreen(event(), {
    ...as,
    answer: ({ method, path }) =>
      method === "GET" && /\/notifications\/channels\/?$/.test(path)
        ? { ok: true, status: 200, body: { channels: [] } }
        : null,
  });
  assert.ok((await screen.findAllByText("No active SMS channel")).length > 0);
  assert.ok(
    screen.getAllByText(/^Nothing goes out on this route until a channel of this kind/).length > 0,
  );
});

test("a route a channel can carry says nothing of it", async () => {
  renderScreen(event(), as);
  assert.ok((await screen.findAllByRole("heading", { name: /^SMS · / })).length > 0);
  assert.ok(screen.queryByText("No active SMS channel") === null);
});

test("an event of a mandatory group keeps its switch on, and says why", async () => {
  renderScreen(<NotificationsScreen view="events" />, as);
  const row = await screen.findByRole("row", { name: /Sign-in code/ });
  assert.ok(within(row).getByText(/^This group is mandatory/));
  await openMenuOf(row);
  assert.ok(await screen.findByRole("menuitem", { name: "Open" }));
  assert.equal(screen.queryByRole("menuitem", { name: "Switch the event off" }), null);
});

test("an event with no route on cannot be switched on, and says so", async () => {
  renderScreen(<NotificationsScreen view="events" />, as);
  const row = await screen.findByRole("row", { name: /Abandoned cart/ });
  assert.ok(within(row).getByText("Every route off"));
  assert.ok(within(row).getByText(/^It has no route that is on/));
});

test("an event is switched off once it is asked about", async () => {
  const { sent } = renderScreen(<NotificationsScreen view="events" />, as);
  await chooseIn(/Order placed/, "Switch the event off");
  const dialog = await screen.findByRole("alertdialog");
  assert.equal(writes(sent).length, 0);
  fireEvent.click(within(dialog).getByRole("button", { name: "Switch off" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/notifications/events/order.placed");
  assert.deepEqual(writes(sent)[0]!.body, { isEnabled: false });
});

test("the events can be narrowed to a group without asking the server again", async () => {
  const { sent } = renderScreen(<NotificationsScreen view="events" />, {
    ...as,
    search: "?f.group=marketing",
  });
  assert.ok(await screen.findByRole("row", { name: /Abandoned cart/ }));
  assert.equal(screen.queryByRole("row", { name: /Order placed/ }), null);
  assert.equal(
    sent.some(({ query }) => query && "group" in query),
    false,
  );
});

test("each route has a test of its own, told which it is", async () => {
  const { sent } = renderScreen(event(), as);
  await screen.findByRole("heading", { name: "SMS · user" });
  const buttons = screen.getAllByRole("button", { name: "Test this route" });
  fireEvent.click(buttons[1]!);
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Send test" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/notifications/events/order.placed/test");
  assert.deepEqual(writes(sent)[0]!.body, { audience: "USER", channelKind: "sms" });
});

test("a test only the operator's own phone stands in the way of leads to their account", async () => {
  renderScreen(channel("ntc_sms"), {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 400,
            body: {
              error: {
                code: "BAD_REQUEST",
                key: "notification.test_send_phone_unverified",
                message: "Verify your own phone first.",
              },
            },
          }
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Send a test" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Send to me" }));
  assert.ok(await within(dialog).findByText("Verify your own phone first."));
  assert.equal(
    within(dialog).getByRole("link", { name: "Open My account" }).getAttribute("href"),
    "/account",
  );
});

/* ---- Patterns ------------------------------------------------------------ */

test("the events with no pattern yet are listed, and one is bound from its row", async () => {
  renderScreen(channel("ntc_sms"), as);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /Approved patterns/ }), { button: 0 });
  const row = await screen.findByRole("row", { name: /Order shipped/ });
  assert.ok(within(row).getByText("On, not arriving"));
  await openMenuOf(row);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Bind a pattern" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(await within(dialog).findByText("This event’s variables: orderNumber"));
});

test("checking a pattern again sends the same binding", async () => {
  const { sent } = renderScreen(channel("ntc_sms"), as);
  fireEvent.mouseDown(await screen.findByRole("tab", { name: /Approved patterns/ }), { button: 0 });
  await openMenuOf(await screen.findByRole("row", { name: /otp-fa-1/ }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Check again" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Check" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PUT /admin/notifications/channels/ntc_sms/patterns");
  assert.ok(await within(dialog).findByText(/waiting/));
});

/* ---- Switching a channel on, and kinds that are off ----------------------- */

test("a channel that is off is switched on from its own page", async () => {
  const { sent } = renderScreen(channel("ntc_sms"), {
    ...as,
    answer: ({ method, path }) =>
      method === "GET" && path === "/admin/notifications/channels/ntc_sms"
        ? {
            ok: true,
            status: 200,
            body: {
              id: "ntc_sms",
              name: "Pattern SMS",
              type: "SMS_IPPANEL",
              kind: "sms",
              isActive: false,
              isDefault: false,
              config: {},
              configFields: [],
            },
          }
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Switch on" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Switch on" }));
  await waitFor(() => assert.deepEqual(writes(sent)[0]?.body, { isActive: true }));
});

test("a kind whose feature is off cannot be chosen, and says what to switch on", async () => {
  const provider = (
    kind: string,
    type: string,
    localizedLabel: string,
    featureOff: string | null,
  ) => ({
    kind,
    featureOff,
    limits: { bodyMaxChars: null, buttonDataMaxBytes: null, buttonsMax: null, smsParts: null },
    providers: [{ type, kind, labelKey: null, localizedLabel, configFields: [] }],
  });
  renderScreen(<NotificationsScreen view="channelNew" />, {
    permissions: [...as.permissions, "features.list"],
    answer: ({ path }) =>
      path === "/admin/notifications/providers/"
        ? {
            ok: true,
            status: 200,
            body: {
              channels: [
                provider("chat", "CHAT_BOT_API", "Messenger bot", "chat_notifications"),
                provider("inbox", "INBOX", "In-app inbox", null),
              ],
            },
          }
        : null,
  });
  const off = (await screen.findByRole("option", {
    name: "Messenger bot · its feature is off",
  })) as HTMLOptionElement;
  assert.equal(off.disabled, true);
  assert.equal(
    screen.getByRole("link", { name: "Features" }).getAttribute("href"),
    "/system/features",
  );
  // The inbox asks for a name, and has no destinations to choose among.
  assert.ok(screen.getByLabelText(/^Name/));
  assert.equal(screen.queryByLabelText(/^Destinations/), null);
});

/* ---- Chat bots ------------------------------------------------------------ */

const bots = <NotificationsScreen view="bots" />;

test("a kept payment says what was paid and where to look for it, and is put aside once", async () => {
  const { sent } = renderScreen(bots, { permissions: [...as.permissions, "payments.*"] });
  await chooseIn(/payment/, "Details");
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("250,000 Toman"));
  assert.equal(
    within(dialog).getByRole("link", { name: "Find the payment" }).getAttribute("href"),
    "/commerce/payment-transactions?q=REF-77",
  );
  fireEvent.click(within(dialog).getByRole("button", { name: "Settle" }));
  const ask = await screen.findByRole("alertdialog");
  fireEvent.click(within(ask).getByRole("button", { name: "Settle" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/chat-bots/updates/cbu_1/settle");
});

test("an update that was handled is not offered to be tried again", async () => {
  renderScreen(bots, as);
  await openMenuOf(await screen.findByRole("row", { name: /message/ }));
  assert.ok(await screen.findByRole("menuitem", { name: "Details" }));
  assert.equal(screen.queryByRole("menuitem", { name: "Retry" }), null);
});

test("a webhook the messenger never answered about is finished by asking again", async () => {
  let posts = 0;
  const { sent } = renderScreen(bots, {
    ...as,
    answer: ({ method, path }) => {
      if (method === "GET" && path === "/admin/notifications/channels/") {
        const body = {
          channels: [
            {
              id: "ntc_bot",
              name: "Support bot",
              kind: "chat",
              type: "CHAT_BOT_API",
              isActive: true,
              isDefault: true,
              config: {},
            },
          ],
        };
        return { ok: true, status: 200, body };
      }
      if (method !== "POST" || (posts += 1) > 1) return null;
      const error = {
        code: "BAD_GATEWAY",
        key: "chat_bots.webhook.unanswered",
        message: "The messenger did not answer.",
      };
      return { ok: false, status: 502, body: { error } };
    },
  });
  fireEvent.click(await screen.findByRole("button", { name: "Register bot webhook" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(await within(dialog).findByRole("button", { name: "Register and rotate" }));
  assert.ok(await within(dialog).findByText("The messenger did not answer."));
  fireEvent.click(within(dialog).getByRole("button", { name: "Try again" }));
  assert.ok(await within(dialog).findByText("https://api.example.test/webhooks/chat/ntc_bot"));
  assert.equal(writes(sent).length, 2);
});

/* ---- Routes and texts ----------------------------------------------------- */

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

test("the texts of an event name each language rather than its code", async () => {
  renderScreen(<NotificationsScreen view="event" params={{ key: "order.placed" }} />, as);
  const tab = await screen.findByRole("tab", { name: /^Texts/ });
  fireEvent.mouseDown(tab, { button: 0 });
  fireEvent.click(tab);
  assert.ok((await screen.findAllByText("Persian")).length > 0);
  assert.ok((await screen.findAllByText("English")).length > 0);
  assert.ok(screen.queryByText("fa") === null);
});

test("a variable the event does not have is refused on the body", async () => {
  const { sent } = renderScreen(template("sms"), as);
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

/**
 * What ProseMirror asks of a layout engine when it moves the caret. jsdom has
 * no layout, so the answers are empty rather than missing.
 */
function withoutLayout() {
  const range = document.createRange().constructor.prototype as Record<string, unknown>;
  range.getClientRects ??= () => [];
  range.getBoundingClientRect ??= () => ({
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
  });
  (document as unknown as Record<string, unknown>).elementFromPoint ??= () => null;
}

/** The body's menu: the subject has one of the same name above it. */
async function chooseFrom(menu: string, item: string) {
  const menus = await screen.findAllByRole("button", { name: menu });
  fireEvent.keyDown(menus.at(-1)!, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: item }));
}

test(
  "an email is written in the editor, held to what an email keeps",
  { timeout: 30_000 },
  async () => {
    withoutLayout();
    const { sent } = renderScreen(template("email"), as);
    const box = await screen.findByRole("textbox", { name: /^Body/ });
    assert.ok(within(box).getByText(/your order is placed/));
    // An email keeps no pictures, tables or direction, so none is offered.
    for (const absent of ["Insert image", "Insert table", "Right to left", "Align to start"]) {
      assert.ok(screen.queryByRole("button", { name: absent }) === null, absent);
    }
    assert.ok(screen.getByRole("button", { name: "Centre" }));
    // A variable is chosen, never typed.
    const editor = (
      box as unknown as { editor: { commands: Record<string, (...a: unknown[]) => boolean> } }
    ).editor;
    editor.commands.focus("end");
    await chooseFrom("Insert a variable", "{{orderTotal}}");
    submit();
    await waitFor(() => assert.equal(writes(sent).length, 1));
    assert.equal(
      (writes(sent)[0]!.body as { body: string }).body,
      "<p>Hello {{customerName}}, your order is placed.{{orderTotal}}</p>",
    );
  },
);

test(
  "a text message counts its messages, and takes variables from a menu",
  { timeout: 30_000 },
  async () => {
    renderScreen(template("sms"), as);
    const box = (await screen.findByLabelText(/^Body/)) as HTMLTextAreaElement;
    assert.ok(await screen.findByText("45 characters · one text message"));
    fireEvent.change(box, { target: { value: "سفارش {{orderNumber}} ثبت شد." } });
    assert.ok(screen.getByText(/^With Persian letters or emoji/));
    box.setSelectionRange(0, 0);
    await chooseFrom("Insert a variable", "{{customerName}}");
    assert.equal(box.value, "{{customerName}}سفارش {{orderNumber}} ثبت شد.");
    // The subject is not sent by text message, and the form says so.
    assert.ok(screen.getByText(/^Not sent with the message/));
  },
);

test(
  "a text message whose channel limits cannot be read is counted in characters, with no warning",
  { timeout: 30_000 },
  async () => {
    renderScreen(template("sms"), {
      ...as,
      answer: ({ path }) =>
        /\/notifications\/providers\/?$/.test(path) ? refusal(503, "UNAVAILABLE") : null,
    });
    const box = (await screen.findByLabelText(/^Body/)) as HTMLTextAreaElement;
    assert.ok(await screen.findByText("45 characters"));
    fireEvent.change(box, { target: { value: "a".repeat(600) } });
    assert.ok(await screen.findByText("600 characters"));
    // Neither a count of messages nor a cut from figures the server did not give.
    assert.ok(screen.queryByText(/text messages?$/) === null);
    assert.ok(screen.queryByText(/cut off when it is sent/) === null);
  },
);

test(
  "a text message is cut where its channel says, and counted by what one holds",
  { timeout: 30_000 },
  async () => {
    renderScreen(template("sms"), {
      ...as,
      answer: ({ path }) =>
        /\/notifications\/providers\/?$/.test(path)
          ? {
              ok: true,
              status: 200,
              body: {
                channels: [
                  {
                    kind: "sms",
                    limits: {
                      bodyMaxChars: 50,
                      smsParts: { gsm7: { single: 40, each: 30 }, ucs2: { single: 20, each: 15 } },
                      buttonsMax: null,
                      buttonDataMaxBytes: null,
                    },
                    providers: [],
                  },
                ],
              },
            }
          : null,
    });
    assert.ok(await screen.findByText("45 characters · 2 text messages"));
    assert.ok(screen.getByText(/^Latin letters only: one message holds 40 characters, or 30/));
    fireEvent.change(screen.getByLabelText(/^Body/), { target: { value: "a".repeat(51) } });
    assert.ok(screen.getByText("Longer than 50 characters: the rest is cut off when it is sent."));
  },
);

test(
  "a chat button is held to the channel's count and to its data's bytes",
  { timeout: 30_000 },
  async () => {
    const { sent } = renderScreen(template("chat"), as);
    assert.ok(await screen.findByText(/^Up to 8 buttons\. A button’s data holds up to 64 bytes/));
    fireEvent.click(screen.getByRole("button", { name: "Add a button" }));
    fireEvent.change(await screen.findByRole("textbox", { name: "Text, row 1" }), {
      target: { value: "Track" },
    });
    const data = screen.getByRole("textbox", { name: "Data, row 1" });
    // Thirty-three Persian letters are sixty-six bytes.
    fireEvent.change(data, { target: { value: "س".repeat(33) } });
    submit();
    assert.ok(
      await screen.findByText(
        "A row is incomplete or holds a value that is not allowed. Check the rows.",
      ),
    );
    assert.equal(writes(sent).length, 0);
    // A variable's value is known only when the message is made, and is held to it then.
    fireEvent.change(data, { target: { value: `track:{{orderNumber}}${"x".repeat(60)}` } });
    submit();
    await waitFor(() => assert.equal(writes(sent).length, 1));
  },
);

test(
  "a variable is offered by the name a text writes, with what a value looks like",
  { timeout: 30_000 },
  async () => {
    renderScreen(template("sms"), as);
    // Beside the text: each one the event has, and an example where the server has one.
    assert.ok(await screen.findByText("For example Q-10482"));
    const menus = await screen.findAllByRole("button", { name: "Insert a variable" });
    fireEvent.keyDown(menus.at(-1)!, { key: "Enter" });
    const item = await screen.findByRole("menuitem", { name: "{{orderTotal}}" });
    const about = document.getElementById(item.getAttribute("aria-describedby") ?? "");
    assert.equal(about?.textContent, "For example 1,250,000");
  },
);

test("a push is a title and one plain paragraph, counted", { timeout: 30_000 }, async () => {
  renderScreen(template("push"), as);
  assert.equal(
    ((await screen.findByRole("textbox", { name: /^Title/ })) as HTMLInputElement).value,
    "Order {{orderNumber}}",
  );
  assert.ok(await screen.findByText("45 characters"));
  assert.ok(screen.getByText(/^Sent as one paragraph of plain text/));
  assert.equal((await screen.findAllByRole("button", { name: "Insert a variable" })).length, 2);
});

test("a chat text says which marks the messenger formats", { timeout: 30_000 }, async () => {
  renderScreen(template("chat"), as);
  assert.ok(await screen.findByText(/^Plain text\. \*bold\*, _italic_/));
  assert.ok(await screen.findByText("45 characters"));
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

/* ---- The delivery log ---------------------------------------------------- */

test("a delivery opens on each try at it, and offers no resend", async () => {
  const { sent } = renderScreen(<NotificationsScreen view="deliveries" />, as);
  const failed = await screen.findByRole("row", { name: /Failed/ });
  fireEvent.click(within(failed).getByRole("button", { name: "order.placed" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(await within(dialog).findByText("The gateway did not answer."));
  assert.ok(within(dialog).getByText("order · QK-10377"));
  assert.ok(within(dialog).getByText(/^Step 2, try 1/));
  assert.ok(within(dialog).getByText(/^There is no resend/));
  assert.equal(writes(sent).length, 0);
});

test("the log is searched by account and narrowed by event", async () => {
  const { sent } = renderScreen(<NotificationsScreen view="deliveries" />, {
    ...as,
    search: "?q=u1&f.eventKey=order.placed",
  });
  assert.ok(await screen.findByRole("row", { name: /order\.placed.*Test/ }));
  const asked = sent.find(({ path }) => path === "/admin/notifications/deliveries/")!;
  assert.equal(asked.query?.userId, "u1");
  assert.equal(asked.query?.eventKey, "order.placed");
  assert.equal(asked.query?.q, undefined);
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

test("the channels' states are tabs, each counted, the troubled ones first", async () => {
  renderScreen(list, as);
  await screen.findByRole("link", { name: /^Pattern SMS/ });
  const tabs = screen.getAllByRole("tab").map((tab) => tab.textContent);
  assert.match(tabs[0]!, /^All\s*\d+$/);
  assert.match(tabs[1]!, /^Having trouble\s*\d+$/);
  assert.match(tabs[2]!, /^Inactive\s*\d+$/);
  const trouble = screen.getByRole("tab", { name: /^Having trouble/ });
  fireEvent.mouseDown(trouble, { button: 0 });
  fireEvent.click(trouble);
  await waitFor(() => assert.equal(screen.queryByRole("row", { name: /Main email/ }), null));
  assert.ok(screen.getByRole("row", { name: /International SMS/ }));
});
