/**
 * The sign-in form after the password: the second step, the puzzle, and the
 * refusals that are not about the password. The network is faked; the hook and
 * both forms are the real ones.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, waitFor } from "@testing-library/react";

import SignInForm from "../../src/components/auth/SignInForm.tsx";
import { markSessionEnded } from "../../src/lib/api/react/session-ended.ts";
import { provesWork } from "../../src/lib/api/session/proof-of-work.ts";
import { renderPanel } from "../support/render.tsx";

type Answer = [status: number, body: unknown];

/** Answers each call in turn, and records what was sent where. */
function server(...answers: Answer[]) {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body)) });
    const [status, body] = answers.shift() ?? [500, null];
    return Response.json(body, { status });
  }) as typeof fetch;
  return { calls, restore: () => (globalThis.fetch = original) };
}

const refusal = (code: string, key?: string): Answer => [
  401,
  { error: { code, key, message: "", status: 401 } },
];

const alertOf = (root: HTMLElement) => root.querySelector("[role=alert]")?.textContent ?? "";
const field = (root: HTMLElement, selector: string) =>
  root.querySelector<HTMLInputElement>(selector)!;

function signIn(root: HTMLElement) {
  fireEvent.change(field(root, "input[name=email]"), { target: { value: "op@example.test" } });
  fireEvent.change(field(root, "input[name=password]"), { target: { value: "right" } });
  fireEvent.submit(root.querySelector("form")!);
}

const CODE = "input[autocomplete=one-time-code]";

test("a second factor owed shows the code step, and a wrong code is said to be a wrong code", async () => {
  const net = server(
    [200, { step: "two-factor" }],
    refusal("UNAUTHORIZED", "security.invalid_two_factor_challenge"),
  );
  try {
    const { container } = renderPanel(<SignInForm />);
    signIn(container);
    await waitFor(() => assert.ok(field(container, CODE)));
    assert.equal(container.querySelector("input[name=password]"), null);
    assert.equal(document.activeElement, field(container, CODE));

    // Too short to be a code: nothing is sent.
    fireEvent.change(field(container, CODE), { target: { value: "123" } });
    fireEvent.submit(container.querySelector("form")!);
    assert.equal(net.calls.length, 1);

    fireEvent.change(field(container, CODE), { target: { value: "111111" } });
    fireEvent.submit(container.querySelector("form")!);
    await waitFor(() =>
      assert.equal(alertOf(container), "That code is wrong or has expired. Enter a fresh one."),
    );
    assert.deepEqual(net.calls[1], { url: "/api/auth/two-factor", body: { code: "111111" } });
    assert.equal(field(container, CODE).value, "", "the refused code was left in the field");
  } finally {
    net.restore();
  }
});

test("a recovery code goes to the same place, and back returns to the password", async () => {
  const net = server(
    [200, { step: "two-factor" }],
    refusal("UNAUTHORIZED", "security.invalid_two_factor_challenge"),
  );
  try {
    const { container, getByRole } = renderPanel(<SignInForm />);
    signIn(container);
    await waitFor(() => assert.ok(field(container, CODE)));

    fireEvent.click(getByRole("button", { name: "Use a recovery code" }));
    const recovery = field(container, "input[name=recovery-code]");
    fireEvent.change(recovery, { target: { value: " ABCDE-FGHIJ " } });
    fireEvent.submit(container.querySelector("form")!);
    await waitFor(() => assert.notEqual(alertOf(container), ""));
    assert.deepEqual(net.calls[1]!.body, { code: "ABCDE-FGHIJ" });

    fireEvent.click(getByRole("button", { name: "Back" }));
    assert.equal(field(container, "input[name=email]").value, "op@example.test");
    assert.equal(field(container, "input[name=password]").value, "");
    assert.equal(alertOf(container), "");
  } finally {
    net.restore();
  }
});

test("a challenge that ran out goes back to the password and says why", async () => {
  const net = server([200, { step: "two-factor" }], refusal("TWO_FACTOR_EXPIRED"));
  try {
    const { container } = renderPanel(<SignInForm />);
    signIn(container);
    await waitFor(() => assert.ok(field(container, CODE)));
    fireEvent.change(field(container, CODE), { target: { value: "111111" } });
    fireEvent.submit(container.querySelector("form")!);

    await waitFor(() => assert.ok(field(container, "input[name=password]")));
    assert.equal(alertOf(container), "The time to enter the code ran out. Sign in again.");
  } finally {
    net.restore();
  }
});

test("a puzzle is solved without the operator, once, and sent with the same credentials", async () => {
  const challenge = { prefix: "puzzle", difficulty: 6 };
  const net = server(
    [200, { step: "proof", challenge }],
    refusal("UNAUTHORIZED", "auth.invalid_credentials"),
  );
  try {
    const { container } = renderPanel(<SignInForm />);
    signIn(container);
    await waitFor(() =>
      assert.equal(alertOf(container), "That email and password do not match an account."),
    );
    assert.equal(net.calls.length, 2);
    const { powPrefix, powSolution, ...credentials } = net.calls[1]!.body as Record<string, string>;
    assert.deepEqual(credentials, { email: "op@example.test", password: "right" });
    assert.equal(powPrefix, challenge.prefix);
    assert.ok(provesWork(challenge, powSolution!));
  } finally {
    net.restore();
  }
});

test("a server that is never satisfied fails instead of looping", async () => {
  const again: Answer = [200, { step: "proof", challenge: { prefix: "p", difficulty: 1 } }];
  const net = server(again, again, again);
  try {
    const { container } = renderPanel(<SignInForm />);
    signIn(container);
    await waitFor(() => assert.equal(alertOf(container), "Something went wrong. Try again."));
    assert.equal(net.calls.length, 2);
  } finally {
    net.restore();
  }
});

test("a CAPTCHA and an expired password are each said for what they are", async () => {
  for (const [answer, sentence] of [
    [[200, { step: "captcha" }], /a check this panel cannot show/],
    [refusal("UNAUTHORIZED", "auth.password_has_expired"), /^This password has expired/],
  ] as [Answer, RegExp][]) {
    const net = server(answer);
    const { container, unmount } = renderPanel(<SignInForm />);
    try {
      signIn(container);
      await waitFor(() => assert.match(alertOf(container), sentence));
    } finally {
      unmount();
      net.restore();
    }
  }
});

/** A browser with passkeys, whose prompt does as told. */
function browserWithPasskeys(prompt: () => Promise<unknown>) {
  const had = Object.getOwnPropertyDescriptor(globalThis, "PublicKeyCredential");
  const credentials = Object.getOwnPropertyDescriptor(navigator, "credentials");
  Object.defineProperty(globalThis, "PublicKeyCredential", {
    configurable: true,
    value: { parseRequestOptionsFromJSON: (options: unknown) => options },
  });
  Object.defineProperty(navigator, "credentials", { configurable: true, value: { get: prompt } });
  return () => {
    if (had) Object.defineProperty(globalThis, "PublicKeyCredential", had);
    else Reflect.deleteProperty(globalThis, "PublicKeyCredential");
    if (credentials) Object.defineProperty(navigator, "credentials", credentials);
    else Reflect.deleteProperty(navigator, "credentials");
  };
}

test("a passkey is offered only by a browser that has them", async () => {
  const net = server([200, { step: "two-factor" }]);
  try {
    const { container, queryByRole } = renderPanel(<SignInForm />);
    signIn(container);
    await waitFor(() => assert.ok(field(container, CODE)));
    assert.equal(queryByRole("button", { name: "Use a passkey" }), null);
  } finally {
    net.restore();
  }
});

test("closing the passkey prompt is not a failure, and a refused passkey is not a wrong code", async () => {
  const answers: (() => Promise<unknown>)[] = [
    () => Promise.reject(Object.assign(new Error("closed"), { name: "NotAllowedError" })),
    () => Promise.resolve({ toJSON: () => ({ id: "key-1" }) }),
  ];
  const restoreBrowser = browserWithPasskeys(() => answers.shift()!());
  const options: Answer = [200, { options: { challenge: "x" } }];
  const net = server(
    [200, { step: "two-factor" }],
    options,
    options,
    refusal("UNAUTHORIZED", "security.invalid_two_factor_challenge"),
  );
  try {
    const { container, findByRole } = renderPanel(<SignInForm />);
    signIn(container);
    const offer = (await findByRole("button", { name: "Use a passkey" })) as HTMLButtonElement;

    fireEvent.click(offer);
    await waitFor(() => assert.equal(net.calls.length, 2));
    await waitFor(() => assert.equal(offer.disabled, false));
    assert.equal(alertOf(container), "");

    fireEvent.click(offer);
    await waitFor(() => assert.match(alertOf(container), /passkey was not accepted/));
    assert.deepEqual(net.calls[3], {
      url: "/api/auth/two-factor",
      body: { passkey: { id: "key-1" } },
    });
  } finally {
    net.restore();
    restoreBrowser();
  }
});

test("after a session ended, the form says so once, and a refusal takes its place", async () => {
  markSessionEnded();
  const net = server(refusal("UNAUTHORIZED", "auth.invalid_credentials"));
  try {
    const { container } = renderPanel(<SignInForm />);
    await waitFor(() => assert.match(container.textContent ?? "", /Your session ended/));
    signIn(container);
    await waitFor(() => assert.ok(alertOf(container)));
    assert.doesNotMatch(container.textContent ?? "", /Your session ended/);
  } finally {
    net.restore();
  }
  // A second visit to the page is an ordinary one.
  const { container } = renderPanel(<SignInForm />);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.doesNotMatch(container.textContent ?? "", /Your session ended/);
});
