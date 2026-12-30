/**
 * Broadcasts: the two things that reach real people, said as the contract says them,
 * and what a draft, a sending one and a finished one each offer.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { BroadcastsScreen } from "../../src/screens/broadcasts/BroadcastsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["broadcasts.*", "notifications.list"] };
const list = <BroadcastsScreen view="list" />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

const tab = async (name: string) => {
  const target = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(target, { button: 0 });
  fireEvent.focus(target);
};

test("the list says where each broadcast stands and what it is", async () => {
  renderScreen(list, as);
  const draft = await screen.findByRole("row", { name: /Holiday notice/ });
  assert.ok(within(draft).getByText("Draft"));
  assert.ok(within(draft).getByText("Marketing"));
  assert.ok(within(draft).getByText("Every customer"));
  const sending = await screen.findByRole("row", { name: /New opening hours/ });
  assert.ok(within(sending).getByText("Sending"));
});

test("only a draft is offered a send, and only one under way a stop", async () => {
  renderScreen(list, as);
  await openRowMenu("Holiday notice");
  assert.ok(await screen.findByRole("menuitem", { name: "Send" }));
  assert.ok(screen.getByRole("menuitem", { name: "Edit draft" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Stop" }) === null);
});

test("a sending broadcast cannot be sent again or edited, only stopped", async () => {
  renderScreen(list, as);
  await openRowMenu("New opening hours");
  assert.ok(await screen.findByRole("menuitem", { name: "Stop" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Send" }) === null);
  assert.ok(screen.queryByRole("menuitem", { name: "Edit draft" }) === null);
});

test("sending says what the contract says, asks for a word, and sends once with a key", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Holiday notice");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Send" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText("Send “Holiday notice”?"));
  assert.ok(within(dialog).getByText(/cannot be edited/));
  assert.ok(within(dialog).getByText(/cannot be called back/));
  assert.ok(within(dialog).getByText(/not known before sending/));
  assert.ok(within(dialog).getByText(/Email|email/));
  const send = within(dialog).getByRole("button", { name: "Send" }) as HTMLButtonElement;
  assert.equal(send.disabled, true);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "send" } });
  fireEvent.click(send);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [made] = writes(sent);
  assert.equal(call(made!), "POST /admin/broadcasts/bc_holiday/send");
  assert.ok(made!.idempotencyKey);
  assert.ok(await screen.findByText("Queued for 4,218 people"));
});

test("a send that is refused says why and sends nothing more", async () => {
  const { sent } = renderScreen(list, {
    ...as,
    answer: ({ method, path }) =>
      method === "POST" && path.endsWith("/send")
        ? refusal(409, "CONFLICT", "Only a draft can be changed or sent.")
        : null,
  });
  await openRowMenu("Holiday notice");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Send" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "send" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Send" }));
  assert.ok(await screen.findByText("Only a draft can be changed or sent."));
  assert.equal(writes(sent).length, 1);
});

test("stopping says what has gone cannot be called back", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("New opening hours");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Stop" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText(/cannot be called back/));
  fireEvent.click(within(dialog).getByRole("button", { name: "Stop sending" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/broadcasts/bc_hours/cancel");
});

test("the test says it is one real message to the operator, and shows the estimate", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Holiday notice");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Test and estimate" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText(/One real message goes through this channel to your own/));
  fireEvent.click(within(dialog).getAllByRole("button", { name: /Send the test to me/ })[0]!);
  assert.ok(await within(dialog).findByText("4,218"));
  assert.ok(within(dialog).getByText("Unknown"));
  const [test] = writes(sent);
  assert.equal(call(test!), "POST /admin/broadcasts/bc_holiday/preview");
});

test("editing a draft keeps the audience's parameters and the locale's subject", async () => {
  const { sent } = renderScreen(
    <BroadcastsScreen view="form" editing params={{ id: "bc_holiday" }} />,
    as,
  );
  const title = (await screen.findByLabelText(/^Title/)) as HTMLInputElement;
  await waitFor(() => assert.equal(title.value, "Holiday notice"));
  fireEvent.change(title, { target: { value: "Holiday news" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [saved] = writes(sent);
  assert.equal(call(saved!), "PATCH /admin/broadcasts/bc_holiday");
  const body = saved!.body as Record<string, unknown>;
  assert.equal(body.title, "Holiday news");
  assert.deepEqual(body.audience, { key: "all_users", params: {} });
  assert.deepEqual(body.content, { en: { text: "A message.", subject: "Hello" } });
  // A marketing message is asked no answer about selling.
  assert.ok(!("confirmService" in body));
});

test("a broadcast's page counts what went and lists who it did not reach", async () => {
  renderScreen(<BroadcastsScreen view="detail" params={{ id: "bc_hours" }} />, as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "New opening hours" }));
  assert.ok(await screen.findByText("2,610"));
  await tab("Not delivered");
  assert.ok(await screen.findByText("usr_amir"));
  assert.ok(screen.getByText("Mailbox full"));
});

test("a delivery that failed leads to the account it was for", async () => {
  const shown = renderScreen(<BroadcastsScreen view="detail" params={{ id: "bc_hours" }} />, {
    permissions: [...as.permissions, "users.view"],
  });
  await tab("Not delivered");
  const row = await screen.findByRole("row", { name: /usr_amir/ });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Open the account" }));
  await waitFor(() => assert.deepEqual(shown.pushed, ["/people/users/usr_amir"]));
});

test("whoever may not read accounts is not offered one from a failed delivery", async () => {
  renderScreen(<BroadcastsScreen view="detail" params={{ id: "bc_hours" }} />, as);
  await tab("Not delivered");
  const row = await screen.findByRole("row", { name: /usr_amir/ });
  assert.equal(
    within(row)
      .queryAllByRole("button")
      .find((one) => one.getAttribute("aria-haspopup")),
    undefined,
  );
});

test("whoever may only read is offered nothing that changes or sends", async () => {
  renderScreen(list, { permissions: ["broadcasts.list"] });
  await screen.findByRole("row", { name: /Holiday notice/ });
  assert.ok(screen.queryByRole("link", { name: "New broadcast" }) === null);
});

test("a refused list says so", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "پیام‌های انبوه" }));
});

test("a new broadcast offers the audiences it can fill in, named in the panel's words", async () => {
  renderScreen(<BroadcastsScreen view="form" />, as);
  const audience = await screen.findByRole("combobox", { name: /^Audience/ });
  await userEvent.setup().click(audience);
  assert.ok(await screen.findByRole("option", { name: "Every customer" }));
  // Core lists the values this one takes, so the form asks for one of them.
  fireEvent.change(audience, { target: { value: "with_identity" } });
  assert.ok(await screen.findByRole("option", { name: "Google" }));
});

test("with no channel switched on, the new broadcast says so and leads to setting one up", async () => {
  renderScreen(<BroadcastsScreen view="form" />, {
    ...as,
    answer: ({ method, path }) =>
      method === "GET" && /^\/admin\/notifications\/channels\/?$/.test(path)
        ? { ok: true, status: 200, body: { channels: [] } }
        : null,
  });
  const link = await screen.findByRole("link", { name: /Set up a channel/ });
  assert.equal(link.getAttribute("href"), "/system/notifications");
  assert.ok(screen.getByText("No channel to send on"));
});

test("with a channel to send on, the new broadcast asks nothing about channels", async () => {
  renderScreen(<BroadcastsScreen view="form" />, as);
  await screen.findByRole("option", { name: "Every customer" });
  await waitFor(() => assert.equal(screen.queryByText("No channel to send on"), null));
});

test("a draft's own page offers what finishes it, and a broadcast underway does not", async () => {
  const draft = renderScreen(<BroadcastsScreen view="detail" params={{ id: "bc_holiday" }} />, as);
  assert.ok(await screen.findByRole("link", { name: "Edit draft" }));
  assert.ok(screen.getByRole("button", { name: "Test and estimate" }));
  assert.ok(screen.getByRole("button", { name: "Send" }));
  draft.unmount();
  renderScreen(<BroadcastsScreen view="detail" params={{ id: "bc_hours" }} />, as);
  await screen.findByRole("heading", { level: 1, name: "New opening hours" });
  assert.equal(screen.queryByRole("button", { name: "Send" }), null);
  assert.equal(screen.queryByRole("link", { name: "Edit draft" }), null);
});

test("a broadcast's languages are named, not given as codes", async () => {
  renderScreen(<BroadcastsScreen view="detail" params={{ id: "bc_holiday" }} />, as);
  await screen.findByRole("heading", { level: 1, name: "Holiday notice" });
  assert.ok(await screen.findByText(/English/));
  assert.equal(screen.queryByText(/^en(, fa)?$/), null);
});

const chat = ({ method, path }: RequestSpec) =>
  method === "GET" && /^\/admin\/notifications\/channels\/?$/.test(path)
    ? {
        ok: true,
        status: 200,
        body: {
          channels: [
            { id: "ntc_bot", name: "Bot", kind: "chat", isActive: true },
            { id: "ntc_mail", name: "Mail", kind: "email", isActive: true },
          ],
        },
      }
    : null;

test("a chat draft asks for buttons and no subject, and each language keeps its own", async () => {
  const { sent } = renderScreen(
    <BroadcastsScreen view="form" editing params={{ id: "bc_join" }} />,
    { ...as, answer: chat },
  );
  const title = (await screen.findByLabelText(/^Title/)) as HTMLInputElement;
  await waitFor(() => assert.equal(title.value, "Join our channel"));
  assert.equal(screen.queryByText("Subject"), null);
  assert.ok(await screen.findByDisplayValue("https://example.com/join"));
  assert.ok(screen.getByText("Which identity"));
  fireEvent.change(title, { target: { value: "Join us" } });
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.channelId, "ntc_bot");
  assert.deepEqual(body.audience, { key: "with_identity", params: { provider: "google" } });
  assert.deepEqual(body.content, {
    en: { text: "Join us.", buttons: [{ text: "Join", url: "https://example.com/join" }] },
    fa: { text: "به ما بپیوندید.", buttons: [{ text: "عضویت", data: "join" }] },
  });
});

test("a new broadcast is marketing until it is said to sell nothing", async () => {
  renderScreen(<BroadcastsScreen view="form" />, { ...as, answer: chat });
  const marketing = await screen.findByRole("radio", { name: /^Marketing/ });
  assert.equal(
    marketing.getAttribute("aria-checked") ?? String((marketing as HTMLInputElement).checked),
    "true",
  );
  assert.equal(screen.queryByText("I confirm this is not marketing"), null);
  fireEvent.click(screen.getByRole("radio", { name: /^Service/ }));
  assert.ok(await screen.findByText("I confirm this is not marketing"));
});

test("the message is shown in a frame that may do nothing, and nothing is sent", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Holiday notice");
  fireEvent.click(await screen.findByRole("menuitem", { name: "See the message" }));
  const frame = await screen.findByTitle("The message as an email shows it");
  assert.equal(frame.getAttribute("sandbox"), "");
  assert.match(frame.getAttribute("srcdoc") ?? "", /A message\./);
  assert.equal(writes(sent).length, 0);
});

test("a message nobody would be sent says why in the panel's words", async () => {
  renderScreen(list, as);
  await openRowMenu("Cancelled one");
  fireEvent.click(await screen.findByRole("menuitem", { name: "See the message" }));
  assert.ok(await screen.findByText("This message would not be sent"));
  assert.ok(screen.getByText(/has no unsubscribe link/));
});

test("a draft can be deleted from its row, and nothing else can", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Holiday notice");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete draft" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete draft" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "DELETE /admin/broadcasts/bc_holiday");
  await openRowMenu("Winter offer");
  await screen.findByRole("menuitem", { name: "Open" });
  assert.equal(screen.queryByRole("menuitem", { name: "Delete draft" }), null);
});

test("a broadcast going out says its counts are live and why people were passed over", async () => {
  renderScreen(<BroadcastsScreen view="detail" params={{ id: "bc_hours" }} />, as);
  assert.ok(await screen.findByText("Counts are live"));
  assert.ok(await screen.findByText("Why these people were passed over"));
  assert.ok(screen.getByText("No email address"));
  assert.ok(screen.getByText("51 people"));
  assert.ok(screen.getByRole("progressbar", { name: "Written and dealt with" }));
});

test("reasons core has purged are not drawn", async () => {
  renderScreen(<BroadcastsScreen view="detail" params={{ id: "bc_winter" }} />, as);
  await screen.findByRole("progressbar");
  assert.equal(screen.queryByText("Why these people were passed over"), null);
  assert.equal(screen.queryByText("Counts are live"), null);
});

test("a draft keeps its channel in the form after the channel is switched off", async () => {
  renderScreen(<BroadcastsScreen view="form" editing params={{ id: "bc_join" }} />, as);
  const channel = (await screen.findByLabelText(/^Channel/)) as HTMLSelectElement;
  await waitFor(() => assert.equal(channel.value, "chat:ntc_bot"));
});
