/**
 * The parts of the account page that are drawn by hand, and the bound ones that
 * a mistake in would cost the operator something.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { MyAccountScreen } from "../../src/screens/my-account/MyAccountScreen.tsx";
import { readUserAgent } from "../../src/screens/my-account/user-agent.ts";
import { refusal, renderScreen } from "../support/screen.tsx";

const account = <MyAccountScreen view="account" />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

const tab = async (name: string) => {
  const target = await screen.findByRole("tab", { name });
  fireEvent.mouseDown(target, { button: 0 });
  fireEvent.focus(target);
};

test("the page says who it is for, and what was asked for and is not confirmed", async () => {
  renderScreen(account);
  // The page has its heading before there is anything under it.
  assert.ok(screen.getByRole("heading", { level: 1 }));
  assert.ok((await screen.findAllByText("Fixture Operator")).length > 0);
  assert.ok(screen.queryByText("Email change waiting for confirmation") === null);
});

test("an email change without a password is sent without one", async () => {
  const { sent } = renderScreen(account);
  fireEvent.click((await screen.findAllByRole("button", { name: "Change" }))[0]!);
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText(/^New email/), {
    target: { value: "new@example.test" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("Email change waiting for confirmation"));
  assert.deepEqual(writes(sent)[0]!.body, { email: "new@example.test" });
});

test("a wrong current password is said beside it", async () => {
  renderScreen(<MyAccountScreen view="password" />, {
    answer: ({ method }) =>
      method === "PATCH"
        ? {
            ok: false,
            status: 401,
            body: {
              error: {
                code: "UNAUTHORIZED",
                key: "auth.current_password_incorrect",
                message: "The current password is not right.",
              },
            },
          }
        : null,
  });
  fireEvent.change(await screen.findByLabelText(/^Current password/), {
    target: { value: "nope" },
  });
  fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: "long enough" } });
  fireEvent.change(screen.getByLabelText(/^Repeat/), { target: { value: "long enough" } });
  fireEvent.submit(document.querySelector("form")!);
  assert.ok(await screen.findByText("The current password is not right."));
  assert.ok(screen.queryByText("This was not saved") === null);
});

test("setting up the app ends with the codes, and only keeping them closes it", async () => {
  const { sent } = renderScreen(account);
  await tab("Security");
  fireEvent.click(await screen.findByRole("button", { name: "Set up" }));
  assert.ok(await screen.findByText("JBSWY3DPEHPK3PXP"));
  fireEvent.change(screen.getByLabelText(/^Six-digit code/), { target: { value: "123456" } });
  fireEvent.submit(document.querySelector("[role=dialog] form")!);
  assert.ok(await screen.findByText("abcde-fghjk"));
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  assert.ok(screen.getByText("abcde-fghjk"));
  fireEvent.click(screen.getByRole("button", { name: "I have kept them" }));
  await waitFor(() => assert.ok(screen.queryByText("abcde-fghjk") === null));
  assert.equal(
    writes(sent).filter(({ path }) => path.endsWith("/2fa/setup")).length,
    1,
    "one key, or the one shown is not the one that counts",
  );
});

test("only what was changed is sent, and a mandatory group cannot be", async () => {
  const { sent } = renderScreen(<MyAccountScreen view="notifications" />);
  const sms = await screen.findByRole("switch", { name: "My cases: SMS" });
  const locked = screen.getByRole("switch", { name: "Account security: Email" });
  assert.ok((locked as HTMLButtonElement).disabled);
  fireEvent.click(sms);
  fireEvent.click(screen.getByRole("button", { name: "Save notifications" }));
  assert.ok(await screen.findByText("Notifications saved"));
  assert.deepEqual(
    writes(sent).map(({ body }) => body),
    [{ preferences: [{ groupKey: "case_progress", channelKind: "sms", enabled: true }] }],
  );
});

test("a failed save keeps what was changed", async () => {
  renderScreen(<MyAccountScreen view="notifications" />, {
    answer: ({ method }) =>
      method === "PATCH" ? refusal(500, "INTERNAL", "Not this time.") : null,
  });
  const sms = await screen.findByRole("switch", { name: "My cases: SMS" });
  fireEvent.click(sms);
  fireEvent.click(screen.getByRole("button", { name: "Save notifications" }));
  assert.ok(await screen.findByText("Not this time."));
  assert.equal(sms.getAttribute("aria-checked"), "true");
});

test("a browser without passkeys is told so rather than given a form", async () => {
  renderScreen(account);
  await tab("Security");
  fireEvent.click(await screen.findByRole("button", { name: "Add a passkey" }));
  assert.ok(await screen.findByText("This browser cannot create a passkey."));
});

test("the device is read off what the browser calls itself", () => {
  const chromeOnMac =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36";
  assert.deepEqual(readUserAgent(chromeOnMac), { browser: "Chrome", system: "macOS" });
  assert.deepEqual(readUserAgent(`${chromeOnMac} Edg/140.0`), {
    browser: "Edge",
    system: "macOS",
  });
  assert.deepEqual(readUserAgent(null), { browser: null, system: null });
});
