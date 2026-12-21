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

const NBSP = " ";
const as = { permissions: ["orders.*"] };
const list = <RefundAttemptsScreen view="list" />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

async function openRowMenu(name: string) {
  const row = await screen.findByRole("row", { name: new RegExp(name) });
  const menu = within(row)
    .getAllByRole("button")
    .find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
}

async function openOutcome(order: string) {
  await openRowMenu(order);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Record the outcome" }));
  return screen.findByRole("alertdialog");
}

test("the list is always asked for pending refunds older than an hour, in each currency", async () => {
  const { sent } = renderScreen(list, as);
  assert.ok(await screen.findByText(`2,190,000${NBSP}IRT`));
  assert.ok(screen.getByText("€12.50"));
  assert.equal(
    sent.find(({ path }) => path === "/admin/refund-attempts/")!.query?.stalePendingMinutes,
    "60",
  );
});

test("nothing can be sent until the statement's outcome is chosen and a note written", async () => {
  renderScreen(list, as);
  const dialog = await openOutcome("QK-10377");
  assert.ok(within(dialog).getByText("Outcome of the refund of order QK-10377"));
  const record = within(dialog).getByRole("button", {
    name: "Record the outcome",
  }) as HTMLButtonElement;
  assert.equal(record.disabled, true);
  fireEvent.click(within(dialog).getByRole("radio", { name: /did not go back/ }));
  fireEvent.change(within(dialog).getByLabelText(/^Note/), { target: { value: "Checked." } });
  assert.equal(record.disabled, false);
});

test("the outcome names the amount and the order, and is sent once with its note", async () => {
  const { sent } = renderScreen(list, as);
  const dialog = await openOutcome("QK-10401");
  fireEvent.click(within(dialog).getByRole("radio", { name: /did not go back/ }));
  assert.ok(
    within(dialog).getByText(/Record that the €12\.50 refund of order QK-10401 did not go back\?/),
  );
  fireEvent.change(within(dialog).getByLabelText(/^Note/), {
    target: { value: "Not in the statement." },
  });
  fireEvent.change(within(dialog).getByLabelText(/^Gateway refund reference/), {
    target: { value: "RF-9" },
  });
  const record = within(dialog).getByRole("button", { name: "Record the outcome" });
  fireEvent.click(record);
  fireEvent.click(record);
  await waitFor(() => assert.equal(writes(sent).length, 1));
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
  fireEvent.click(within(dialog).getByRole("button", { name: "Record the outcome" }));
  assert.ok(await screen.findByText("Already settled."));
  assert.ok(screen.getByRole("alertdialog"));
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
  assert.ok(
    within(row)
      .queryAllByRole("button")
      .every((one) => one.getAttribute("aria-haspopup") === null),
  );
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
