/**
 * Reviews and comments: the queue, a post with its thread and reports, and the
 * profiles an instance moderates.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { UgcScreen } from "../../src/screens/ugc/UgcScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["ugc.*"] };
const list = <UgcScreen view="list" />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const call = ({ method, path }: RequestSpec) => `${method} ${path}`;

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup") === "menu")!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

const tab = async (name: string) => {
  const target = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(target, { button: 0 });
  fireEvent.focus(target);
};

test("the queue says what each post is, who wrote it and how often it was reported", async () => {
  renderScreen(list, as);
  const row = await screen.findByRole("row", { name: /Lovely and fresh/ });
  assert.ok(within(row).getByText("Amir Kazemi"));
  assert.ok(within(row).getByText("amir@example.test"));
  assert.ok(within(row).getByText("On Walnut kernels"));
  assert.ok(within(row).getByText("Comment"));
  assert.ok(within(row).getByText("3 reports"));
  const review = await screen.findByRole("row", { name: /Worth it/ });
  assert.ok(within(review).getByText("Review"));
  const guest = await screen.findByRole("row", { name: /Buy cheap watches/ });
  assert.ok(within(guest).getByText("A guest"));
});

test("approving sends the decision for that post and is not offered for an approved one", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Lovely and fresh");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Approve" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.deepEqual(writes(sent), []);
  fireEvent.click(within(dialog).getByRole("button", { name: "Approve" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/ugc/ugc_1/moderate");
  assert.deepEqual(writes(sent)[0]!.body, { status: "APPROVED" });
});

test("an approved post has no approve in its menu", async () => {
  renderScreen(list, as);
  await openRowMenu("Worth it");
  await screen.findByRole("menuitem", { name: "Make private" });
  assert.ok(screen.queryByRole("menuitem", { name: "Approve" }) === null);
});

test("making a post private asks first and leaves its status alone", async () => {
  const { sent } = renderScreen(list, as);
  await openRowMenu("Lovely and fresh");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Make private" }));
  const dialog = await screen.findByRole("alertdialog");
  assert.ok(within(dialog).getByText(/its status does not change/));
  fireEvent.click(within(dialog).getByRole("button", { name: "Make private" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/ugc/ugc_1/private");
  assert.deepEqual(writes(sent)[0]!.body, { isPrivate: true });
});

test("a post's page has its text, its thread and each report", async () => {
  renderScreen(<UgcScreen view="detail" params={{ id: "ugc_1" }} />, as);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "Comment by Amir Kazemi" }));
  assert.ok(await screen.findByText("Lovely and fresh."));
  await tab("Reports");
  assert.ok(await screen.findByText("Contains a phone number"));
  assert.ok(screen.getAllByText("No reason given").length > 0);
});

test("an official reply is sent as plain text unless another format is chosen", async () => {
  const { sent } = renderScreen(<UgcScreen view="detail" params={{ id: "ugc_1" }} />, as);
  fireEvent.click(await screen.findByRole("button", { name: "Official reply" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^Reply/), { target: { value: "Thank you" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Publish reply" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "POST /admin/ugc/ugc_1/reply");
  assert.deepEqual(writes(sent)[0]!.body, { bodySource: "Thank you", bodyFormat: "plain" });
});

test("profiles are approved from their own list", async () => {
  const { sent } = renderScreen(<UgcScreen view="profiles" />, as);
  await openRowMenu("Reza Akbari");
  fireEvent.click(await screen.findByRole("menuitem", { name: "Approve" }));
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Approve" }),
  );
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(call(writes(sent)[0]!), "PATCH /admin/ugc/profiles/usr_reza/moderate");
  assert.deepEqual(writes(sent)[0]!.body, { status: "APPROVED" });
});

test("a moderator of one organisation is refused the profiles and told so", async () => {
  renderScreen(<UgcScreen view="profiles" />, {
    ...as,
    answer: () => refusal(403, "FORBIDDEN", "Profiles are moderated by the instance."),
  });
  assert.ok(await screen.findByText("Profiles are moderated by the instance."));
});

test("whoever may only read is offered no decision", async () => {
  renderScreen(list, { permissions: ["ugc.list"] });
  await screen.findByRole("row", { name: /Lovely and fresh/ });
  await openRowMenu("Lovely and fresh").catch(() => undefined);
  assert.ok(screen.queryByRole("menuitem", { name: "Approve" }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "دیدگاه‌ها" }));
});

test("posts are decided many at once through core's bulk resource for them", async () => {
  const { sent } = renderScreen(list, {
    ...as,
    answer: ({ method, path, body }) => {
      if (method === "GET" && /^\/admin\/bulk\/ugc\/actions\/?$/.test(path))
        return {
          ok: true,
          status: 200,
          body: {
            actions: ["approve", "reject", "spam"].map((action) => ({ action, label: action })),
          },
        };
      if (method === "POST" && /^\/admin\/bulk\/ugc\/?$/.test(path)) {
        const { ids, action } = body as { ids: string[]; action: string };
        return {
          ok: true,
          status: 200,
          body: {
            action,
            processed: ids.length,
            succeeded: ids.length,
            failed: 0,
            dryRun: false,
            results: ids.map((id) => ({ id, ok: true })),
          },
        };
      }
      return null;
    },
  });
  const rows = await screen.findAllByRole("checkbox", { name: /Select/ });
  fireEvent.click(rows.at(-1)!);
  fireEvent.click(await screen.findByRole("button", { name: "Approve" }));
  const confirm = screen.queryByRole("alertdialog");
  if (confirm) fireEvent.click(within(confirm).getByRole("button", { name: "Approve" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  const [run] = writes(sent);
  assert.equal(call(run!), "POST /admin/bulk/ugc");
  assert.equal((run!.body as { action: string }).action, "approve");
});

test("the queue and the profiles keep the operator's saved views", async () => {
  const { sent } = renderScreen(list, as);
  assert.ok(await screen.findByRole("button", { name: /Save this view/ }));
  await waitFor(() =>
    assert.ok(
      sent.some(({ path, query }) => /saved-views/.test(path) && String(query?.resource) === "ugc"),
    ),
  );
});

test("the reported-only filter is a button that says it is on, and asks for the reported ones", async () => {
  const { sent } = renderScreen(list, as);
  const only = await screen.findByRole("button", { name: "Reported only" });
  assert.equal(only.getAttribute("aria-pressed"), "false");
  assert.ok(screen.queryByRole("combobox", { name: "Reported only" }) === null);
  fireEvent.click(only);
  await waitFor(() => assert.ok(sent.some(({ query }) => query?.reportedOnly === "true")));
  await waitFor(() =>
    assert.equal(
      screen.getByRole("button", { name: "Reported only" }).getAttribute("aria-pressed"),
      "true",
    ),
  );
});
