import assert from "node:assert/strict";
import test from "node:test";

/**
 * `DecisionQueue` driven the way an operator drives it: with the
 * keyboard's targets, never waiting on a request, and reading the partial
 * state as the normal case it is.
 */
import * as React from "react";
import { act, fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import { DecisionQueue } from "../../src/components/ui/decision-queue.tsx";
import { type Decision, defineOutcomes } from "../../src/components/ui/decision-queue-model.ts";
import type { AppError } from "../../src/lib/api/app-error.ts";

const outcomes = defineOutcomes([
  { value: "approve", label: "Approve", tone: "accept", reason: "optional" },
  { value: "reject", label: "Reject", tone: "refuse", reason: "required", maxLength: 100 },
] as const);
type D = Decision<typeof outcomes>;

const ITEMS = [
  { id: "a", title: "First request" },
  { id: "b", title: "Second request" },
  { id: "c", title: "Third request" },
];

const settle = () =>
  act(async () => {
    for (let hop = 0; hop < 5; hop++) await new Promise((resolve) => setTimeout(resolve, 5));
  });

/** A resolver whose answers the test releases, so "moves on while sending" is observable. */
function server(refuse: Record<string, AppError> = {}) {
  const sent: D[] = [];
  const waiting: (() => void)[] = [];
  const decide = (decision: D) =>
    new Promise<void>((resolve, reject) => {
      sent.push(decision);
      waiting.push(() => {
        const refusal = refuse[decision.itemId];
        if (refusal) {
          delete refuse[decision.itemId];
          reject(refusal);
        } else resolve();
      });
    });
  const answer = () => act(async () => void waiting.splice(0).forEach((go) => go()));
  return { sent, decide, answer };
}

function mount(props: Record<string, unknown> = {}, api = server()) {
  let reloads = 0;
  const view = renderPanel(
    <DecisionQueue
      label="Requests"
      items={ITEMS}
      total={3}
      outcomes={outcomes}
      decide={api.decide}
      renderItem={(item) => <p>Context for {item.title}</p>}
      onReload={() => (reloads += 1)}
      {...props}
    />,
  );
  return { ...view, api, reloads: () => reloads };
}

const heading = (view: ReturnType<typeof mount>) =>
  view.container.querySelector("article h1, article h2, article h3, article h4")!;

test("a decision is sent and the queue moves on at once, with focus on the next item", async () => {
  const view = mount();
  assert.equal(heading(view).textContent, "First request");
  act(() => view.getByRole("button", { name: "Approve" }).click());

  // Moved on before the server has answered.
  assert.equal(heading(view).textContent, "Second request");
  assert.equal(document.activeElement, heading(view), "focus follows the queue");
  assert.deepEqual(view.api.sent, [{ itemId: "a", outcome: "approve", reason: undefined }]);
  assert.match(view.container.textContent ?? "", /Sending: Approve/);

  await view.api.answer();
  assert.match(view.container.textContent ?? "", /Decided: Approve/);
});

test("a refusal needs its reason: without one nothing is sent and the field says so", async () => {
  const view = mount();
  assert.match(view.container.textContent ?? "", /Required when you choose Reject/);
  act(() => view.getByRole("button", { name: "Reject" }).click());
  assert.deepEqual(view.api.sent, []);
  const field = view.getByLabelText(/^Reason/) as HTMLTextAreaElement;
  assert.equal(field.getAttribute("aria-invalid"), "true");
  assert.equal(document.activeElement, field);
  assert.match(view.container.textContent ?? "", /Give a reason before choosing Reject/);

  fireEvent.change(field, { target: { value: "  Duplicate of 1040  " } });
  act(() => view.getByRole("button", { name: "Reject" }).click());
  assert.deepEqual(view.api.sent, [
    { itemId: "a", outcome: "reject", reason: "Duplicate of 1040" },
  ]);
  assert.equal(
    (view.getByLabelText(/^Reason/) as HTMLTextAreaElement).value,
    "",
    "cleared for the next",
  );
});

test("partial: a refused decision is listed first with the server's words, and its retry resends it", async () => {
  const api = server({
    b: { code: "CONFLICT", message: "It changed after it was listed.", status: 409 },
  });
  const view = mount({}, api);
  act(() => view.getByRole("button", { name: "Approve" }).click());
  fireEvent.change(view.getByLabelText(/^Reason/), { target: { value: "Not ours" } });
  act(() => view.getByRole("button", { name: "Reject" }).click());
  await api.answer();

  // Announced where focus is not: the operator is already on the next item.
  const status = view.container.querySelector('[role="status"]');
  assert.equal(status?.textContent, "1 decision did not go through");
  const failures = view.getByRole("button", { name: "Try again" }).closest("ul")!;
  assert.match(failures.textContent ?? "", /Second request/);
  assert.match(failures.textContent ?? "", /Reject: It changed after it was listed\./);
  // The others went through: this is partial, not an error.
  assert.match(view.container.textContent ?? "", /Decided: Approve/);
  assert.equal(heading(view).textContent, "Third request", "the queue did not stop");

  act(() => view.getByRole("button", { name: "Try again" }).click());
  assert.deepEqual(api.sent.at(-1), { itemId: "b", outcome: "reject", reason: "Not ours" });
  await api.answer();
  assert.equal(view.queryByRole("button", { name: "Try again" }), null);
  assert.equal(view.container.querySelector('[role="status"]')?.textContent, "");
});

test("skip is not a decision: it is counted apart, and the summary leads back to it", async () => {
  const view = mount();
  act(() => view.getByRole("button", { name: "Skip for now" }).click());
  act(() => view.getByRole("button", { name: "Approve" }).click());
  act(() => view.getByRole("button", { name: "Approve" }).click());
  await view.api.answer();

  assert.deepEqual(
    view.api.sent.map((decision) => decision.itemId),
    ["b", "c"],
    "nothing was sent for the skipped item",
  );
  const summary = view.getByRole("heading", { name: "Nothing left to decide" });
  assert.equal(document.activeElement, summary, "focus lands on the summary when the last goes");
  assert.match(view.container.textContent ?? "", /Not decided1/);
  assert.match(view.container.textContent ?? "", /1 not decided/);

  act(() => view.getByRole("button", { name: "Back to the skipped item" }).click());
  await settle();
  assert.equal(heading(view).textContent, "First request");
  assert.equal(document.activeElement, heading(view));
});

test("an item that arrives decided is counted and not offered again", () => {
  const view = mount({ items: [{ ...ITEMS[0], decided: "approve" }, ITEMS[1]] });
  assert.equal(heading(view).textContent, "Second request");
  const listed = view.getByRole("list", { name: "Items in this queue" });
  assert.equal(listed.querySelectorAll("button").length, 1, "only the open one is a button");
  assert.match(listed.textContent ?? "", /Decided: Approve/);
});

test("empty is a finished queue with a way to check again, never an error", () => {
  const view = mount({ items: [] });
  assert.match(view.container.textContent ?? "", /Nothing is waiting for a decision/);
  assert.equal(view.container.querySelector('[role="alert"]'), null);
  act(() => view.getByRole("button", { name: "Check for more" }).click());
  assert.equal(view.reloads(), 1);
});

test("a failed list offers a retry, a 403 is drawn as a refusal with none, and loading is busy", () => {
  const failed = mount({ items: undefined, error: { code: "INTERNAL", message: "", status: 500 } });
  act(() => failed.getByRole("button", { name: /try again/i }).click());
  assert.equal(failed.reloads(), 1);

  const forbidden = mount({
    items: undefined,
    error: { code: "FORBIDDEN", message: "", status: 403 },
  });
  assert.equal(forbidden.container.querySelector("button"), null);

  const loading = mount({ items: undefined });
  assert.equal(
    loading.container.querySelector('[aria-busy="true"]')?.getAttribute("aria-label"),
    "Requests",
  );
});

test("leaving cancels what is still being sent", async () => {
  const signals: AbortSignal[] = [];
  const view = mount({
    decide: (_: D, signal: AbortSignal) => {
      signals.push(signal);
      return new Promise(() => {});
    },
  });
  act(() => view.getByRole("button", { name: "Approve" }).click());
  view.unmount();
  assert.equal(signals[0]?.aborted, true);
});
