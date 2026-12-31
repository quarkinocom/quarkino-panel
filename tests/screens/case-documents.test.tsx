/** The queue of case documents: what waits first, and each decision sent to its own case. */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { CaseDocumentsScreen } from "../../src/screens/case-documents/CaseDocumentsScreen.tsx";
import { refusal, renderScreen, steppingUp } from "../support/screen.tsx";

const as = { permissions: ["cases.*"] };
const queue = <CaseDocumentsScreen view="list" />;
const writes = (sent: readonly RequestSpec[]) =>
  sent
    .filter(({ method }) => method !== "GET")
    .map(({ method, path, body }) => ({ call: `${method} ${path}`, body }));

async function openRowMenu(name: RegExp) {
  const menu = within(await screen.findByRole("row", { name }))
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup") === "menu")!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

test("the queue opens on what waits, and its tabs lead to the rest", async () => {
  renderScreen(queue, as);
  const row = await screen.findByRole("row", { name: /Identity/ });
  assert.ok(within(row).getByText("CASE-9HB4ZQ2N"));
  assert.equal(screen.queryByRole("row", { name: /Certificate/ }), null);
  const tab = screen.getByRole("button", { name: /^Pending/ });
  assert.equal(tab.getAttribute("aria-pressed"), "true");
  assert.ok(screen.getByRole("button", { name: /^Rejected/ }));
  assert.equal(screen.queryByRole("searchbox"), null);
});

test("a document is approved on its own case", async () => {
  const { sent } = renderScreen(queue, as);
  await openRowMenu(/Identity/);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Approve" }));
  const question = await screen.findByRole("alertdialog");
  fireEvent.click(within(question).getByRole("button", { name: "Approve" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.match(writes(sent)[0]!.call, /\/admin\/cases\/case_1\/documents\/doc_1/);
  assert.deepEqual(writes(sent)[0]!.body, { status: "approved" });
});

test("a rejection carries the note for the applicant", async () => {
  const { sent } = renderScreen(queue, as);
  await openRowMenu(/Identity/);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Reject with a note" }));
  const dialog = await screen.findByRole("dialog");
  assert.ok(within(dialog).getByText("Identity · CASE-9HB4ZQ2N"));
  fireEvent.click(within(dialog).getByRole("radio", { name: /^Reject/ }));
  fireEvent.change(within(dialog).getByRole("textbox"), { target: { value: "Too dark" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "Save decision" }));
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { status: "rejected", note: "Too dark" });
});

test("a file is downloaded with a ticket for its own case", async () => {
  const { sent } = renderScreen(queue, as);
  await openRowMenu(/Identity/);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Open the file" }));
  fireEvent.click(await screen.findByRole("button", { name: "Download" }));
  await waitFor(() => assert.equal(screen.queryByRole("dialog"), null));
  assert.equal(writes(sent)[0]!.call, "POST /admin/cases/case_1/documents/doc_1/download-token");
  const [file] = sent.filter(({ path }) => path.endsWith("/download"));
  assert.ok(file?.query?.token);
});

test("a document whose case is gone can be neither opened nor decided", async () => {
  renderScreen(queue, {
    ...as,
    answer: ({ path }) =>
      path === "/admin/cases/documents"
        ? {
            ok: true,
            status: 200,
            body: {
              items: [
                {
                  id: "doc_9",
                  type: "Lost paper",
                  status: "pending",
                  createdAt: "2026-12-16T09:00:00.000Z",
                  caseId: null,
                  trackingCode: null,
                  ownerEmail: null,
                },
              ],
              total: 1,
              page: 1,
              pageSize: 25,
            },
          }
        : null,
  });
  const row = await screen.findByRole("row", { name: /Lost paper/ });
  assert.ok(
    !within(row)
      .queryAllByRole("button")
      .some((one) => one.getAttribute("aria-haspopup")),
  );
});

test("a refused queue says so", async () => {
  renderScreen(queue, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
});

test("a ticket that asks for a fresh factor is asked for again once it is given", async () => {
  const { ui, answer } = steppingUp(queue);
  const { sent } = renderScreen(ui, { ...as, answer });
  await openRowMenu(/Identity/);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Open the file" }));
  fireEvent.click(await screen.findByRole("button", { name: "Download" }));
  await waitFor(() => assert.equal(screen.queryByRole("dialog"), null));
  assert.equal(writes(sent).length, 2);
  assert.ok(sent.some(({ path }) => path.endsWith("/download")));
});
