import assert from "node:assert/strict";
import test, { mock } from "node:test";

/**
 * The sign-in form when the server says *wait*.
 *
 * The clock is `node:test`'s, and only `setInterval` and `Date` are mocked:
 * React's scheduler and the render helper need the real `setTimeout`, and
 * the countdown uses nothing else. No `waitFor` — it polls on the timers this
 * test has taken over, and its failure mode under `node --test` is an OOM
 * rather than a message.
 */
import * as React from "react";
import { act, fireEvent } from "@testing-library/react";

import { renderPanel } from "../support/render.tsx";
import SignInForm from "../../src/components/auth/SignInForm.tsx";

function throttledFetch(retryAfterSeconds?: number) {
  const calls: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    calls.push(String(input));
    return new Response(
      JSON.stringify({
        error: { code: "TOO_MANY_REQUESTS", message: "", status: 429, retryAfterSeconds },
      }),
      { status: 429, headers: { "content-type": "application/json" } },
    );
  }) as typeof fetch;
  return { calls, restore: () => (globalThis.fetch = original) };
}

/** The request and its `.json()` are two hops; drain both. */
async function settle() {
  for (let hop = 0; hop < 3; hop++) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

async function signIn(container: HTMLElement) {
  fireEvent.change(container.querySelector("input[name=email]")!, {
    target: { value: "operator@example.test" },
  });
  fireEvent.change(container.querySelector("input[name=password]")!, {
    target: { value: "wrong" },
  });
  fireEvent.submit(container.querySelector("form")!);
  await settle();
}

const submitOf = (container: HTMLElement) =>
  container.querySelector<HTMLButtonElement>("button[type=submit]")!;
const alertOf = (container: HTMLElement) =>
  container.querySelector("[role=alert]")?.textContent ?? "";

test("a stated wait is said once, counted on the button, and ends with the button back", async () => {
  mock.timers.enable({ apis: ["setInterval", "Date"], now: 1_000_000 });
  const server = throttledFetch(30);
  try {
    const { container } = renderPanel(<SignInForm />);
    await signIn(container);

    assert.equal(alertOf(container), "Too many attempts. Try again in 30 seconds.");
    assert.equal(submitOf(container).disabled, true);
    assert.equal(submitOf(container).textContent, "Wait 30 seconds");

    act(() => mock.timers.tick(10_000));
    assert.equal(submitOf(container).textContent, "Wait 20 seconds");
    // The alert is a live region: it must not have ticked with the button.
    assert.equal(alertOf(container), "Too many attempts. Try again in 30 seconds.");

    // Enter in a field while waiting sends nothing.
    fireEvent.submit(container.querySelector("form")!);
    await settle();
    assert.equal(server.calls.length, 1, "the form was sent during the wait");

    act(() => mock.timers.tick(20_000));
    assert.equal(submitOf(container).disabled, false);
    assert.equal(submitOf(container).textContent, "Sign in");
    // Changed exactly once more, now that it is true.
    assert.equal(alertOf(container), "Too many attempts earlier. You can try again now.");
  } finally {
    server.restore();
    mock.timers.reset();
  }
});

test("under fa the wait is in Persian digits", async () => {
  mock.timers.enable({ apis: ["setInterval", "Date"], now: 1_000_000 });
  const server = throttledFetch(120);
  try {
    const { container } = renderPanel(<SignInForm />, { locale: "fa" });
    await signIn(container);
    // Two minutes, not 120 seconds, and the digits are the locale's.
    assert.match(alertOf(container), /۲ دقیقهٔ دیگر/);
    assert.match(submitOf(container).textContent ?? "", /^۲ دقیقه صبر کنید$/);
  } finally {
    server.restore();
    mock.timers.reset();
  }
});

test("without a stated wait, the message is the one it always was and nothing is disabled", async () => {
  const server = throttledFetch(undefined);
  try {
    const { container } = renderPanel(<SignInForm />);
    await signIn(container);
    assert.equal(alertOf(container), "Too many attempts. Wait a moment and try again.");
    assert.equal(submitOf(container).disabled, false);
    assert.equal(submitOf(container).textContent, "Sign in");
  } finally {
    server.restore();
  }
});
