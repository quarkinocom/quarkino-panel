/**
 * What the client does about a refusal that says when to come back, and about
 * a file that was not opened because opening it could not be recorded.
 */
import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { act, fireEvent, screen } from "@testing-library/react";
import * as React from "react";

import { useNotRecorded } from "../../src/components/session/useNotRecorded.tsx";
import { ErrorState } from "../../src/components/ui/error-state.tsx";
import { quarkinoAdapter } from "../../src/lib/api/adapters/quarkino.ts";
import type { AppError } from "../../src/lib/api/app-error.ts";
import { shouldRetry } from "../../src/lib/api/query-client.ts";
import { ApiClient, type RawResponse, type RequestSpec } from "../../src/lib/api/transport.ts";
import { renderPanel } from "../support/render.tsx";

const refusal = (status: number, key: string, wait?: string): RawResponse => ({
  ok: false,
  status,
  body: { error: { code: "SERVICE_UNAVAILABLE", key, message: "Not now." } },
  retryAfter: wait ?? null,
});
const fine: RawResponse = { ok: true, status: 200, body: { done: true } };

const talking = (
  answers: RawResponse[],
  askAgain?: (error: AppError) => Promise<boolean>,
): { client: ApiClient; sent: RequestSpec[] } => {
  const sent: RequestSpec[] = [];
  const client = new ApiClient({
    baseUrl: "",
    adapter: quarkinoAdapter,
    transport: async (spec) => {
      sent.push(spec);
      return answers[Math.min(sent.length, answers.length) - 1]!;
    },
    fallbackMessage: "No answer.",
    askAgain,
  });
  return { client, sent };
};
const failed = (asked: Promise<unknown>) =>
  asked.then(
    () => assert.fail("it was not refused"),
    (error: AppError) => error,
  );

test("a limit is kept to: nothing is sent until the wait the server named is over", async () => {
  mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
  try {
    const { client, sent } = talking([refusal(429, "rate_limit.exceeded", "20"), fine]);
    const spec = { method: "POST", path: "/admin/x" } as const;
    const first = await failed(client.request(spec));
    assert.equal(first.retryAt, 1_020_000);
    mock.timers.tick(5_000);
    const again = await failed(client.request(spec));
    assert.equal(again.retryAfterSeconds, 15);
    assert.equal(sent.length, 1);
    // Another operation was not limited.
    await client.request({ method: "POST", path: "/admin/y" });
    mock.timers.tick(15_000);
    await client.request(spec);
    assert.equal(sent.length, 3);
  } finally {
    mock.timers.reset();
  }
});

test("a question that took too long waits; a narrower one does not", async () => {
  const { client, sent } = talking([refusal(503, "database.took_too_long", "30"), fine]);
  const ask = (from: string) =>
    client.request({ method: "GET", path: "/admin/reports/sales", query: { from } });
  await failed(ask("2020"));
  await failed(ask("2020"));
  assert.equal(sent.length, 1);
  await ask("2026");
  assert.equal(sent.length, 2);
});

test("a read waits by itself only for a moment that is near", () => {
  const error = { code: "X", message: "", status: 503 };
  assert.equal(shouldRetry(0, { ...error, retryAfterSeconds: 2 }), true);
  assert.equal(shouldRetry(0, { ...error, retryAfterSeconds: 60 }), false);
});

test("a file that could not be recorded is asked about once, and asked for again", async () => {
  const asked: string[] = [];
  const { client, sent } = talking(
    [refusal(503, "payments.receipt_not_recorded"), refusal(503, "x.y_not_recorded"), fine],
    async (error) => {
      asked.push(error.message);
      return true;
    },
  );
  assert.deepEqual(await client.request({ method: "GET", path: "/admin/f", file: true }), {
    done: true,
  });
  assert.equal(sent.length, 3);
  assert.equal(asked.length, 2);
});

test("told to stop, it ends as a refusal that was already said", async () => {
  const { client } = talking([refusal(503, "a.b_not_recorded")], async () => false);
  const error = await failed(client.request({ method: "GET", path: "/admin/f" }));
  assert.equal(error.told, true);
});

test("a request that carried a one-time ticket is not sent again as it was", async () => {
  const { client, sent } = talking([refusal(503, "a.b_not_recorded")], async () => true);
  const error = await failed(client.request({ method: "GET", path: "/admin/f", once: true }));
  assert.equal(sent.length, 1);
  assert.equal(error.notRecorded, true);
  assert.equal(error.told, undefined);
});

function Asks({ onAnswer }: { onAnswer: (again: boolean) => void }) {
  const { ask, dialog } = useNotRecorded();
  return (
    <>
      <button
        type="button"
        onClick={() =>
          void ask({ code: "X", status: 503, message: "The receipt was not opened." }).then(
            onAnswer,
          )
        }
      >
        Open
      </button>
      {dialog}
    </>
  );
}

test("the dialog says the server's sentence and both answers close it", async () => {
  const answers: boolean[] = [];
  renderPanel(<Asks onAnswer={(again) => answers.push(again)} />);
  for (const name of ["Try again", "Not now"]) {
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    assert.ok(await screen.findByText("The receipt was not opened."));
    await act(async () => fireEvent.click(screen.getByRole("button", { name })));
    assert.equal(screen.queryByText("The receipt was not opened."), null);
  }
  assert.deepEqual(answers, [true, false]);
});

test("the retry of a refusal with a wait counts down before it can be pressed", () => {
  renderPanel(<ErrorState message="Too many." onRetry={() => {}} retryAt={Date.now() + 9_500} />);
  const retry = screen.getByRole("button", { name: /^Try again in \d+ s$/ });
  assert.equal(retry.hasAttribute("disabled"), true);
});
