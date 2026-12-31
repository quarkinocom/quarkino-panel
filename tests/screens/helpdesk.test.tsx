/**
 * The helpdesk's desk: what each state of a conversation offers, what a reply sends and
 * what happens to it when the server holds it back, and where a conversation goes.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RawResponse, RequestSpec } from "../../src/lib/api/transport.ts";
import { HelpdeskScreen } from "../../src/screens/helpdesk/HelpdeskScreen.tsx";
import { renderScreen, steppingUp } from "../support/screen.tsx";

const as = {
  permissions: ["helpdesk_conversations.*", "helpdesk_moderation.*", "people.*"],
  capabilities: ["helpdesk:assign"],
};
const agent = { permissions: ["helpdesk_conversations.*"] };
const desk = <HelpdeskScreen view="desk" />;
const open = (id: string) => <HelpdeskScreen view="ticket" params={{ id }} />;
const writes = (sent: readonly RequestSpec[]) =>
  sent.filter(({ method, path }) => method !== "GET" && !path.endsWith("/receipts"));
const refused = (status: number, key: string, message: string): RawResponse => ({
  ok: false,
  status,
  body: { error: { code: status === 422 ? "VALIDATION_FAILED" : "CONFLICT", key, message } },
});
const reply = async (text: string) =>
  fireEvent.change(await screen.findByRole("textbox", { name: "Reply to the customer" }), {
    target: { value: text },
  });

test("the queues say how many are open in each, and pressing one asks for it", async () => {
  const { sent } = renderScreen(desk, as);
  const waiting = await screen.findByRole("button", { name: /Chats waiting 1/ });
  fireEvent.click(waiting);
  await waitFor(() => assert.ok(sent.some(({ query }) => query?.sessionState === "QUEUED")));
});

test("each conversation leads to its page, and the queue goes along", async () => {
  renderScreen(desk, { ...as, search: "?queue=mine" });
  const link = await screen.findByRole("link", { name: /#12 Parcel not arrived/ });
  assert.equal(link.getAttribute("href"), "/engagement/helpdesk/cnv_ticket?queue=mine");
});

test("a ticket's thread tells a reply, a note and an event apart", async () => {
  renderScreen(open("cnv_ticket"), as);
  const thread = await screen.findByRole("log");
  assert.ok(
    await within(thread).findByText(
      /Assigned to Sample Admin in Order support|Assigned to Sample Admin/,
    ),
  );
  assert.ok(within(thread).getAllByText("Internal note, the customer does not see it").length >= 2);
  // The one still being scanned is named and cannot be opened.
  assert.ok(within(thread).getByRole("button", { name: "Open post-sms.jpg" }));
  assert.ok(within(thread).queryByRole("button", { name: "Open receipt.pdf" }) === null);
});

test("only one's own note, and only while it is new, can be changed", async () => {
  renderScreen(open("cnv_ticket"), as);
  assert.equal((await screen.findAllByRole("button", { name: "Edit the note" })).length, 1);
});

test("a reply carries the last message that was on the screen and one id of its own", async () => {
  const { sent } = renderScreen(open("cnv_ticket"), as);
  await screen.findByText(/Still nothing/);
  await reply("It is on its way.");
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const body = writes(sent)[0]!.body as Record<string, unknown>;
  assert.equal(body.visibility, "PUBLIC");
  assert.equal(body.basedOnSeq, 6);
  assert.match(String(body.clientMessageId), /^[0-9a-f-]{36}$/);
  assert.equal("force" in body, false);
});

test("a reply held back keeps its words and is sent anyway only when that is pressed", async () => {
  let held = true;
  const { sent } = renderScreen(open("cnv_size"), {
    ...as,
    answer: ({ method, path }) => {
      if (method !== "POST" || !path.endsWith("/messages") || !held) return null;
      held = false;
      return refused(409, "helpdesk.stale_reply", "Somebody replied meanwhile.");
    },
  });
  await screen.findByText(/Which size/);
  await reply("The large one is in stock.");
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  assert.ok(await screen.findByText("Somebody replied meanwhile."));
  const box = screen.getByRole("textbox", { name: "Reply to the customer" });
  assert.equal((box as HTMLTextAreaElement).value, "The large one is in stock.");
  assert.equal(writes(sent).length, 1);
  fireEvent.click(screen.getByRole("button", { name: "Send anyway" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  const [first, second] = writes(sent).map(({ body }) => body as Record<string, unknown>);
  assert.equal(second!.force, true);
  assert.equal(second!.clientMessageId, first!.clientMessageId);
});

test("a note says it is one on its button, and is sent as one", async () => {
  const { sent } = renderScreen(open("cnv_invoice"), as);
  await screen.findByText(/our company’s name/);
  fireEvent.click(screen.getByRole("radio", { name: "Internal note" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Internal note" }), {
    target: { value: "Ask finance." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add the note" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as { visibility: string }).visibility, "INTERNAL");
});

test("a waiting chat is picked up before it is answered, and a full agent is told so", async () => {
  renderScreen(open("cnv_waiting"), {
    ...agent,
    answer: ({ path }) =>
      path.endsWith("/claim")
        ? refused(409, "helpdesk.over_capacity", "You already serve 3 chats.")
        : null,
  });
  assert.ok(await screen.findByText("This chat is waiting"));
  assert.ok(screen.queryByRole("button", { name: "Send reply" }) === null);
  fireEvent.click(screen.getByRole("button", { name: "Pick up" }));
  const dialog = await screen.findByRole("dialog", { name: /Finish a chat first/ });
  assert.ok(within(dialog).getByText("You already serve 3 chats."));
});

test("a closed ticket takes nothing more and leads to the one that follows it", async () => {
  renderScreen(open("cnv_closed"), as);
  assert.ok(await screen.findByText(/nothing can be added to it/));
  assert.ok(screen.getByText("Continued in #14"));
  assert.ok(screen.queryByRole("textbox") === null);
});

test("words somebody typed are not passed off as an account's", async () => {
  renderScreen(open("cnv_chat"), as);
  assert.ok((await screen.findAllByText("Typed, not verified")).length > 0);
  assert.ok(screen.getAllByText("Not verified").length > 0);
});

test("a transfer reaches only who can take a chat now, and needs a word why", async () => {
  const { sent } = renderScreen(open("cnv_chat"), as);
  fireEvent.click(await screen.findByRole("button", { name: "Transfer" }));
  const dialog = await screen.findByRole("dialog", { name: /Transfer the chat/ });
  const full = await within(dialog).findByRole("radio", { name: /Zahra Nouri/ });
  assert.equal((full as HTMLButtonElement).disabled, true);
  fireEvent.click(within(dialog).getByRole("radio", { name: /Sara Mohammadi/ }));
  fireEvent.click(within(dialog).getByRole("button", { name: "Transfer" }));
  assert.ok(await within(dialog).findByText(/Write why/));
  assert.deepEqual(writes(sent), []);
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "Wants navy." } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Transfer" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { note: "Wants navy.", toAgentId: "usr_sara" });
});

test("a conversation that leaves the operator's sight says where it went", async () => {
  const { pushed } = renderScreen(<>{open("cnv_invoice")}</>, as);
  fireEvent.click(await screen.findByRole("button", { name: "Assign" }));
  const dialog = await screen.findByRole("dialog", { name: /Assign/ });
  const team = within(dialog).getByRole("combobox");
  await within(dialog).findByRole("option", { name: "Finance" });
  fireEvent.change(team, { target: { value: "dep_finance" } });
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "An invoice." } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Assign" }));
  await waitFor(() => assert.deepEqual(pushed, ["/engagement/helpdesk"]));
  renderScreen(desk, as);
  assert.ok((await screen.findAllByText("Moved to Finance")).length > 0);
});

test("one out of reach is not found, and the desk is one press away", async () => {
  renderScreen(open("cnv_nowhere"), as);
  assert.ok(await screen.findByText("This conversation was not found"));
  assert.ok(screen.getByRole("button", { name: "Back to the desk" }));
});

test("an agent who is no lead is not offered to assign", async () => {
  renderScreen(open("cnv_size"), agent);
  await screen.findByText(/Which size/);
  assert.ok(screen.queryByRole("button", { name: "Assign" }) === null);
});

test("a canned reply is found by its shortcut and named with what is sent", async () => {
  const { sent } = renderScreen(open("cnv_ended"), as);
  await screen.findByText(/Thank you for your help/);
  await reply("/");
  fireEvent.click(await screen.findByRole("button", { name: /Delivery delay/ }));
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal((writes(sent)[0]!.body as { cannedReplyId: string }).cannedReplyId, "can_delay");
});

test("a shortcut that is taken is said beside the shortcut", async () => {
  renderScreen(<HelpdeskScreen view="cannedForm" />, {
    permissions: ["helpdesk_conversations.*", "helpdesk_settings.*"],
  });
  fireEvent.change(await screen.findByLabelText(/^Shortcut/), { target: { value: "delay" } });
  fireEvent.change(screen.getByLabelText(/^Title/), { target: { value: "Late" } });
  fireEvent.change(screen.getAllByRole("textbox").at(-1)!, { target: { value: "Sorry." } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText(/Another reply uses this shortcut/));
});

test("a ban names what it covers, and only one in force can be lifted", async () => {
  renderScreen(<HelpdeskScreen view="bans" />, as);
  assert.ok(await screen.findByText("The visitor and their address"));
  const menus = screen.getAllByRole("row").filter((row) =>
    within(row)
      .queryAllByRole("button")
      .some((one) => one.getAttribute("aria-haspopup")),
  );
  assert.equal(menus.length, 2);
});

const attach = (...names: string[]) =>
  fireEvent.change(document.querySelector('input[type="file"]')!, {
    target: { files: names.map((name) => new File(["%PDF-1.7"], name)) },
  });

test("a file goes up on its own, and the reply names it", async () => {
  const { sent } = renderScreen(open("cnv_ticket"), as);
  await reply("The receipt is here.");
  attach("receipt.pdf");
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.ok(writes(sent)[0]!.body instanceof FormData);
  const button = screen.getByRole("button", { name: "Send reply" }) as HTMLButtonElement;
  await waitFor(() => assert.equal(button.disabled, false));
  fireEvent.click(button);
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.equal((writes(sent)[1]!.body as { attachmentIds: string[] }).attachmentIds.length, 1);
});

test("a file the server refuses says why beside its name, and is not sent with the reply", async () => {
  const { sent } = renderScreen(open("cnv_ticket"), {
    ...as,
    answer: ({ method, path }) =>
      method === "POST" && path.endsWith("/attachments")
        ? refused(422, "media.type_not_allowed", "Files of this type are not accepted.")
        : null,
  });
  await reply("The receipt is here.");
  attach("receipt.exe");
  assert.ok(await screen.findByText(/Files of this type are not accepted/));
  assert.ok(screen.getByText("receipt.exe"));
  fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
  await waitFor(() => assert.equal(writes(sent).length, 2));
  assert.equal("attachmentIds" in (writes(sent)[1]!.body as object), false);
});

test("a reply whose file can no longer be used keeps its words and lets the file go", async () => {
  renderScreen(open("cnv_ticket"), {
    ...as,
    answer: ({ method, path }) =>
      method === "POST" && path.endsWith("/messages")
        ? refused(409, "helpdesk.attachment_not_usable", "Attach the file again.")
        : null,
  });
  await reply("The receipt is here.");
  attach("receipt.pdf");
  const button = screen.getByRole("button", { name: "Send reply" }) as HTMLButtonElement;
  await screen.findByRole("button", { name: /Remove/ });
  await waitFor(() => assert.equal(button.disabled, false));
  fireEvent.click(button);
  assert.ok(await screen.findByText("Attach the file again."));
  const box = screen.getByRole("textbox", { name: "Reply to the customer" });
  assert.equal((box as HTMLTextAreaElement).value, "The receipt is here.");
  assert.equal(screen.queryByRole("button", { name: /Remove/ }), null);
});

test("on a phone the page is named by who is asking", async () => {
  renderScreen(open("cnv_ticket"), as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: /Parcel not arrived/ }));
});

test("files whose upload asks for a fresh factor go up once it is given", async () => {
  const { ui, answer } = steppingUp(open("cnv_ticket"));
  const { sent } = renderScreen(ui, {
    ...as,
    // Only the upload is held back: a receipt nobody pressed for would be refused too.
    answer: (spec) => (spec.path.endsWith("/attachments") ? answer(spec) : null),
  });
  await reply("The receipt is here.");
  attach("receipt.pdf");
  await screen.findByRole("button", { name: /Remove/ });
  await waitFor(() => assert.equal(writes(sent).length, 2));
  const button = screen.getByRole("button", { name: "Send reply" }) as HTMLButtonElement;
  await waitFor(() => assert.equal(button.disabled, false));
});
