/**
 * Refunds the gateway never answered: the outcome is final, so it is said with the
 * amount and the order before it can be sent, and it is sent once.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { RefundAttemptsScreen } from "../../src/screens/refund-attempts/RefundAttemptsScreen.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const as = { permissions: ["orders.*", "orders.*.*"] };
const list = <RefundAttemptsScreen view="list" />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for/ }), { key: "Enter" });
}

async function openOutcome(order: string) {
  await openRowMenu(order);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Record the outcome" }));
  return screen.findByRole("dialog");
}

test("each refund is drawn in the currency that came with it", async () => {
  const { sent } = renderScreen(list, as);
  assert.ok(await screen.findByText("2,190,000 Toman"));
  assert.ok(screen.getByText("€12.50"));
  assert.ok(sent.some(({ path }) => path === "/admin/refund-attempts/"));
});

test("the age of a pending refund is the server's to choose until the operator picks one", async () => {
  const { sent } = renderScreen(list, as);
  assert.ok(await screen.findByRole("row", { name: /QK-10415/ }));
  const asked = sent.find(({ path }) => path === "/admin/refund-attempts/");
  assert.equal(asked?.query?.stalePendingMinutes, undefined);
});

test("one attempt opens by its id, as an order leads to it", async () => {
  const { sent } = renderScreen(list, { ...as, search: "f.ids=ra_2" });
  assert.ok(await screen.findByRole("row", { name: /QK-10401/ }));
  assert.equal(screen.queryByRole("row", { name: /QK-10377/ }), null);
  assert.ok(sent.every(({ query }) => query?.ids === "ra_2"));
});

test("an attempt too young to decide says so, and offers no decision", async () => {
  renderScreen(list, {
    ...as,
    answer: ({ method }) =>
      method === "POST"
        ? {
            ok: false,
            status: 409,
            body: {
              error: {
                code: "CONFLICT",
                key: "refund_resolution.attempt_in_flight",
                message: "The gateway may still answer.",
              },
            },
          }
        : null,
  });
  const dialog = await openOutcome("QK-10415");
  fireEvent.click(within(dialog).getByRole("radio", { name: /did not go back/ }));
  fireEvent.change(within(dialog).getByLabelText(/^Note/), { target: { value: "Checked." } });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("The gateway may still answer."));
  assert.equal(screen.getByRole("dialog").querySelector("form"), null);
});

test("the page says step by step how to decide", async () => {
  renderScreen(list, as);
  fireEvent.click(await screen.findByRole("button", { name: "How to decide" }));
  assert.equal(within(await screen.findByRole("dialog")).getAllByRole("listitem").length, 4);
});

test("nothing is sent until the statement's outcome is chosen and a note written", async () => {
  const { sent } = renderScreen(list, as);
  const dialog = await openOutcome("QK-10377");
  fireEvent.submit(dialog.querySelector("form")!);
  fireEvent.click(within(dialog).getByRole("radio", { name: /did not go back/ }));
  fireEvent.submit(dialog.querySelector("form")!);
  assert.equal(writes(sent).length, 0);
  fireEvent.change(within(dialog).getByLabelText(/^Note/), { target: { value: "Checked." } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
});

test("the outcome names the amount and the order, and is sent once with its note", async () => {
  const { sent } = renderScreen(list, as);
  const dialog = await openOutcome("QK-10401");
  assert.ok(within(dialog).getByText("Record the outcome of the €12.50 refund of order QK-10401"));
  assert.ok(within(dialog).getByText(/This is final\./));
  fireEvent.click(within(dialog).getByRole("radio", { name: /did not go back/ }));
  fireEvent.change(within(dialog).getByLabelText(/^Note/), {
    target: { value: "Not in the statement." },
  });
  fireEvent.change(within(dialog).getByLabelText(/^Gateway refund reference/), {
    target: { value: "RF-9" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  await waitFor(() => assert.ok(screen.queryByRole("dialog") === null));
  assert.equal(writes(sent).length, 1);
  assert.equal(writes(sent)[0]!.path, "/admin/refund-attempts/ra_2/resolve");
  assert.deepEqual(writes(sent)[0]!.body, {
    outcome: "FAILED",
    note: "Not in the statement.",
    refundRef: "RF-9",
  });
});

test("a refund already settled is refused in the dialog, which stays open", async () => {
  renderScreen(list, {
    ...as,
    answer: ({ method }) =>
      method === "POST" ? refusal(409, "CONFLICT", "Already settled.") : null,
  });
  const dialog = await openOutcome("QK-10377");
  fireEvent.click(within(dialog).getByRole("radio", { name: /went back/ }));
  fireEvent.change(within(dialog).getByLabelText(/^Note/), { target: { value: "Checked." } });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("Already settled."));
  assert.ok(screen.getByRole("dialog"));
});

test("an attempt that is settled offers no outcome", async () => {
  renderScreen(list, {
    ...as,
    answer: ({ method }) =>
      method === "GET"
        ? {
            ok: true,
            status: 200,
            body: {
              attempts: [
                {
                  id: "ra_9",
                  orderId: "ord_9",
                  orderNumber: "QK-10300",
                  outcome: "SUCCEEDED",
                  amountMinor: 100,
                  currency: "USD",
                  claimedAt: "2026-12-01T09:00:00.000Z",
                },
              ],
              total: 1,
              page: 1,
              pageSize: 25,
            },
          }
        : null,
  });
  const row = await screen.findByRole("row", { name: /QK-10300/ });
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for/ }), { key: "Enter" });
  assert.ok(await screen.findByRole("menuitem", { name: "Open the order" }));
  assert.ok(screen.queryByRole("menuitem", { name: "Record the outcome" }) === null);
});

test("a refused list is refused, with no way to try again", async () => {
  renderScreen(list, { ...as, answer: () => refusal(403, "FORBIDDEN", "Not yours.") });
  assert.ok(await screen.findByText("Not yours."));
  assert.ok(screen.queryByRole("button", { name: /again|retry/i }) === null);
});

test("the screen is Persian for a Persian reader", async () => {
  renderScreen(list, { ...as, locale: "fa" });
  assert.ok(await screen.findByRole("heading", { level: 1, name: "بازپرداخت‌های ناتمام" }));
});
