/**
 * The session ended while a form held unsaved input, and the page stayed.
 *
 * What the dialog owes the operator is the order of the telling — nothing was
 * saved, here is how to keep it, and *who* the page will carry on as — so the
 * tests read it the way they do: by role and by name, against a faked `/me`.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { SessionEndedDialog } from "../../src/components/session/SessionEndedDialog.tsx";

function fakeMe(answer: () => Response) {
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: URL | RequestInfo) => {
    const url = new URL(String(input), "http://localhost");
    return url.pathname === "/api/auth/me" ? answer() : new Response(null, { status: 404 });
  }) as typeof fetch;
  return () => {
    globalThis.fetch = original;
  };
}

/**
 * Let the faked `/me` answer. Not `findBy*`: those poll through RTL's
 * `waitFor`, which beside a Radix dialog's timers has driven `node --test` out
 * of memory in this repo before — `copy-button.test.tsx` records the idiom.
 */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

const SIGNED_IN = () =>
  Response.json({
    session: {
      id: "u2",
      email: "second@example.test",
      displayName: "Second Operator",
      capabilities: [],
      backend: "quarkino",
    },
  });

test("it says first that nothing was saved, and offers a sign-in that does not leave the page", () => {
  renderPanel(<SessionEndedDialog open onResume={() => undefined} onLeave={() => undefined} />);

  const dialog = screen.getByRole("dialog", { name: "Your session has ended" });
  assert.match(dialog.textContent ?? "", /has not been saved/);

  const signIn = screen.getByRole("link", { name: "Sign in in a new tab" });
  assert.equal(signIn.getAttribute("href"), "/signin");
  // A new tab is the whole point: this one holds the form.
  assert.equal(signIn.getAttribute("target"), "_blank");
});

test("checking before signing in says so, and does not offer to continue", async () => {
  const user = userEvent.setup({ document });
  const restore = fakeMe(() => Response.json({}, { status: 401 }));
  try {
    renderPanel(<SessionEndedDialog open onResume={() => undefined} onLeave={() => undefined} />);
    await user.click(screen.getByRole("button", { name: "I have signed in again" }));

    await settle();
    assert.ok(screen.getByText(/still signed out/));
    assert.equal(screen.queryByRole("button", { name: "Continue" }), null);
  } finally {
    restore();
  }
});

test("once signed in elsewhere, it names who before it continues as them", async () => {
  const user = userEvent.setup({ document });
  const restore = fakeMe(SIGNED_IN);
  let resumed = 0;
  try {
    renderPanel(
      <SessionEndedDialog open onResume={() => (resumed += 1)} onLeave={() => undefined} />,
    );
    await user.click(screen.getByRole("button", { name: "I have signed in again" }));

    await settle();
    const status = screen.getByRole("status");
    assert.match(status.textContent ?? "", /Second Operator/);
    assert.match(status.textContent ?? "", /second@example\.test/);
    // Naming is not continuing: the operator has to read it and agree.
    assert.equal(resumed, 0);

    await user.click(screen.getByRole("button", { name: "Continue" }));
    assert.equal(resumed, 1);
  } finally {
    restore();
  }
});

test("leaving is offered, named for what it costs, and does not close on Escape", async () => {
  const user = userEvent.setup({ document });
  let left = 0;
  renderPanel(<SessionEndedDialog open onResume={() => undefined} onLeave={() => (left += 1)} />);

  await user.keyboard("{Escape}");
  assert.ok(screen.getByRole("dialog"), "Escape closed a dialog nothing else will reopen");

  await user.click(screen.getByRole("button", { name: "Leave without saving" }));
  assert.equal(left, 1);
});

test("an operator with no display name is named once, by email", async () => {
  const user = userEvent.setup({ document });
  const restore = fakeMe(() =>
    Response.json({
      session: {
        id: "u3",
        email: "third@example.test",
        displayName: "third@example.test",
        capabilities: [],
        backend: "quarkino",
      },
    }),
  );
  try {
    renderPanel(<SessionEndedDialog open onResume={() => undefined} onLeave={() => undefined} />);
    await user.click(screen.getByRole("button", { name: "I have signed in again" }));
    await settle();
    const text = screen.getByRole("status").textContent ?? "";
    assert.equal(text.split("third@example.test").length - 1, 1, text);
  } finally {
    restore();
  }
});
