/**
 * The first password: what stands in for the shell until it is replaced.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { renderToString } from "react-dom/server";

import PasswordChangeForm from "../../src/components/session/PasswordChangeForm.tsx";
import { PasswordChangeGate } from "../../src/components/session/PasswordChangeGate.tsx";
import type { AppError } from "../../src/lib/api/app-error.ts";
import { SessionProvider } from "../../src/lib/api/react/SessionProvider.tsx";
import { SessionSeedProvider } from "../../src/lib/api/react/session-seed.tsx";
import type { Session } from "../../src/lib/api/session/capabilities.ts";
import { renderPanel } from "../support/render.tsx";
import en from "../../messages/en.json" with { type: "json" };

const OPERATOR: Session = {
  id: "u1",
  email: "op@example.test",
  displayName: "Op",
  capabilities: [],
  twoFactor: false,
  hasPasskey: false,
  passwordChangeRequired: true,
  backend: "quarkino",
};

const gate = (session: Session) =>
  renderPanel(
    <SessionSeedProvider seed={{ session, hasCredential: true }}>
      <SessionProvider>
        <PasswordChangeGate onChangePassword={async () => {}}>
          <p>The panel</p>
        </PasswordChangeGate>
      </SessionProvider>
    </SessionSeedProvider>,
  );

test("the shell is not drawn until the first password is replaced", async () => {
  const view = gate(OPERATOR);
  assert.ok(await view.findByRole("heading", { name: "Change your password" }));
  assert.equal(view.queryByText("The panel"), null);
});

test("everybody else gets the shell", () => {
  const view = gate({ ...OPERATOR, passwordChangeRequired: false });
  assert.ok(view.getByText("The panel"));
});

const input = (root: HTMLElement, name: string) =>
  root.querySelector<HTMLInputElement>(`input[name=${name}]`)!;

function fill(root: HTMLElement, current: string, next: string, repeat: string) {
  fireEvent.change(input(root, "current-password"), { target: { value: current } });
  fireEvent.change(input(root, "new-password"), { target: { value: next } });
  fireEvent.change(input(root, "repeat-password"), { target: { value: repeat } });
  fireEvent.submit(root.querySelector("form")!);
}

test("each refusal is said beside the field it is about", async () => {
  const refusals: AppError[] = [
    { code: "UNAUTHORIZED", key: "auth.current_password_incorrect", message: "", status: 401 },
    {
      code: "VALIDATION_FAILED",
      message: "",
      status: 422,
      fields: { password: "Use at least 12 characters." },
    },
  ];
  const sent: unknown[] = [];
  let done = 0;
  const { container } = renderPanel(
    <PasswordChangeForm
      onChangePassword={async (change) => {
        sent.push(change);
        const refusal = refusals.shift();
        if (refusal) throw refusal;
      }}
      onDone={() => (done += 1)}
      onSignOut={() => {}}
    />,
  );
  const text = () => container.textContent ?? "";

  fill(container, "old", "new password", "new passwort");
  await waitFor(() => assert.match(text(), /two passwords are not the same/));
  assert.equal(sent.length, 0, "a mistyped repeat was sent");

  fill(container, "wrong", "new password", "new password");
  await waitFor(() => assert.match(text(), /not your current password/));
  assert.equal(input(container, "current-password").getAttribute("aria-invalid"), "true");

  fill(container, "old", "new password", "new password");
  await waitFor(() => assert.match(text(), /at least 12 characters/));
  assert.equal(input(container, "new-password").getAttribute("aria-invalid"), "true");

  fill(container, "old", "a longer password", "a longer password");
  await waitFor(() => assert.equal(done, 1));
  assert.deepEqual(sent.at(-1), { currentPassword: "old", newPassword: "a longer password" });
});

const noop = () => {};

test("the server's form cannot be typed in or sent until it works", () => {
  // An operator reaches it by a full load: what was typed before React took the
  // fields over was thrown away, and a press of Save was the browser's own
  // submit, with the passwords in the address.
  const html = renderToString(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <PasswordChangeForm onChangePassword={async () => {}} onDone={noop} onSignOut={noop} />
    </NextIntlClientProvider>,
  );
  assert.match(html, /<fieldset[^>]* disabled=""/);
});

test("once it works, it is open and the current password has the focus", async () => {
  const { container } = renderPanel(
    <PasswordChangeForm onChangePassword={async () => {}} onDone={noop} onSignOut={noop} />,
  );
  assert.equal(container.querySelector("fieldset")?.disabled, false);
  await waitFor(() => assert.ok(document.activeElement === input(container, "current-password")));
});
