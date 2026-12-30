/**
 * Asking for a reset link, and setting a password from one.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, waitFor } from "@testing-library/react";

import ForgotPasswordForm from "../../src/components/auth/ForgotPasswordForm.tsx";
import ResetPasswordForm from "../../src/components/auth/ResetPasswordForm.tsx";
import { renderPanel } from "../support/render.tsx";

type Answer = [status: number, body: unknown];

/** Answers each call in turn, and records what was sent where. */
async function withServer(
  answers: Answer[],
  run: (calls: { url: string; body: unknown }[]) => Promise<void>,
) {
  const calls: { url: string; body: unknown }[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body)) });
    const [status, body] = answers.shift() ?? [500, null];
    return Response.json(body, { status });
  }) as typeof fetch;
  try {
    await run(calls);
  } finally {
    globalThis.fetch = original;
  }
}

const refusal = (status: number, error: Record<string, unknown>): Answer => [
  status,
  { error: { code: "BAD_REQUEST", message: "", status, ...error } },
];

const input = (root: HTMLElement, name: string) =>
  root.querySelector<HTMLInputElement>(`input[name=${name}]`)!;

test("a throttled request says how long, and a sent one never says whose address it is", async () => {
  await withServer(
    [refusal(429, { code: "RATE_LIMITED", retryAfterSeconds: 30 }), [200, { ok: true }]],
    async (calls) => {
      const { container, findByRole } = renderPanel(<ForgotPasswordForm />);
      const send = () => fireEvent.submit(container.querySelector("form")!);

      send();
      assert.equal(calls.length, 0, "an empty address was sent");

      fireEvent.change(input(container, "email"), { target: { value: " op@example.test " } });
      send();
      await waitFor(() => assert.match(container.textContent ?? "", /Try again in 30 seconds/));

      send();
      assert.ok(await findByRole("heading", { name: "Check your email" }));
      assert.match(container.textContent ?? "", /If an account exists/);
      assert.deepEqual(calls[1], {
        url: "/api/auth/password-reset",
        body: { email: "op@example.test" },
      });
    },
  );
});

test("a new password is refused beside its field, then saved", async () => {
  await withServer(
    [
      refusal(422, { code: "VALIDATION_FAILED", fields: { password: "Used recently." } }),
      [200, { ok: true }],
    ],
    async (calls) => {
      const { container, findByRole } = renderPanel(<ResetPasswordForm hasLink />);
      const send = (next: string, repeat = next) => {
        fireEvent.change(input(container, "new-password"), { target: { value: next } });
        fireEvent.change(input(container, "repeat-password"), { target: { value: repeat } });
        fireEvent.submit(container.querySelector("form")!);
      };

      send("one password", "another");
      assert.equal(calls.length, 0, "a mistyped repeat was sent");

      send("one password");
      await waitFor(() => assert.match(container.textContent ?? "", /Used recently/));

      send("better password");
      assert.ok(await findByRole("heading", { name: "Password changed" }));
      assert.deepEqual(calls[1], {
        url: "/api/auth/password-reset-complete",
        body: { password: "better password" },
      });
    },
  );
});

test("a link that is not good offers a new one, before or after the form", async () => {
  const early = renderPanel(<ResetPasswordForm hasLink={false} />);
  const offer = early.getByRole("link", { name: "Get a new link" });
  assert.equal(offer.getAttribute("href"), "/forgot-password");
  early.unmount();

  await withServer([refusal(400, { key: "auth.password_reset_invalid" })], async () => {
    const { container, findByRole } = renderPanel(<ResetPasswordForm hasLink />);
    fireEvent.change(input(container, "new-password"), { target: { value: "one password" } });
    fireEvent.change(input(container, "repeat-password"), { target: { value: "one password" } });
    fireEvent.submit(container.querySelector("form")!);
    assert.ok(await findByRole("heading", { name: "Link expired" }));
  });
});

test("the least length is said before a password is typed, and only where it is known", () => {
  const known = renderPanel(<ResetPasswordForm hasLink minLength={10} />);
  assert.match(known.container.textContent ?? "", /At least 10 characters\./);
  known.unmount();
  const unknown = renderPanel(<ResetPasswordForm hasLink />);
  assert.doesNotMatch(unknown.container.textContent ?? "", /At least/);
});
