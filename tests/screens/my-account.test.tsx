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
import { WorkspaceStateProvider } from "../../src/lib/workspace/WorkspaceProvider.tsx";
import { refusal, renderScreen } from "../support/screen.tsx";

const account = <MyAccountScreen view="account" />;
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");

/** A tab by its name, whatever count is beside it. */
const tab = async (name: string) => {
  const target = await screen.findByRole("tab", { name: new RegExp(`^${name}`) });
  fireEvent.mouseDown(target, { button: 0 });
  fireEvent.focus(target);
};

test("the page says who it is for, and what was asked for and is not confirmed", async () => {
  renderScreen(account);
  // The page has its heading before there is anything under it.
  assert.ok(screen.getByRole("heading", { level: 1 }));
  assert.ok((await screen.findAllByText("Operator")).length > 0);
  assert.ok(screen.queryByText("Email change waiting for confirmation") === null);
});

test("an installation's own roles are named, and an operator's own role keeps its key", async () => {
  renderScreen(account, { locale: "fa" });
  // In the row of roles, and beside the page's name.
  assert.ok((await screen.findAllByText(/مدیر کل/)).length > 1);
  assert.ok(screen.queryByText(/super_admin/) === null);
  assert.ok(screen.getAllByText(/custom_desk/).length > 0);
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
  assert.ok(screen.getByText(/^A link went to new@example\.test/));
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
  // The phone scans the same address the key is part of; the key is still there to type.
  assert.ok(screen.getByRole("img", { name: "QR code for your authenticator app" }));
  assert.ok(screen.getByText("Or type this key", { exact: true }));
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

test("no heading is more than one level below the one before it", async () => {
  renderScreen(account);
  await tab("Security");
  await screen.findByText("Work laptop");
  const levels = screen.getAllByRole("heading").map((node) => Number(node.tagName.slice(1)));
  const skips = levels.filter((level, at) => at > 0 && level > levels[at - 1]! + 1);
  assert.equal(skips.length, 0, levels.join(" "));
});

test("only what was changed is sent, and a mandatory group cannot be", async () => {
  const { sent } = renderScreen(<MyAccountScreen view="notifications" />);
  const sms = await screen.findByRole("checkbox", { name: "Case progress: SMS" });
  // A mandatory group lists its channels and says why; it offers nothing to untick.
  assert.ok(screen.queryByRole("checkbox", { name: /^Account security/ }) === null);
  assert.ok(screen.getByText("Email and Inbox"));
  assert.ok(screen.getByText(/^Mandatory: Always sent, to keep the account safe/));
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
  const sms = await screen.findByRole("checkbox", { name: "Case progress: SMS" });
  fireEvent.click(sms);
  fireEvent.click(screen.getByRole("button", { name: "Save notifications" }));
  assert.ok(await screen.findByText("Not this time."));
  assert.equal(sms.getAttribute("aria-checked"), "true");
});

test("the cadence, the tracking and the other preferences each go where they are kept", async () => {
  const { sent } = renderScreen(<MyAccountScreen view="notifications" />);
  // A mandatory group has none: only "Case progress" gathers its email.
  const cadence = await screen.findByLabelText("Email cadence");
  fireEvent.change(cadence, { target: { value: "hourly" } });
  fireEvent.click(screen.getByRole("switch", { name: "Track opens and clicks" }));
  fireEvent.click(screen.getByRole("switch", { name: "News about new features" }));
  fireEvent.click(screen.getByRole("button", { name: "Save notifications" }));
  assert.ok(await screen.findByText("Notifications saved"));
  assert.deepEqual(
    writes(sent).map(({ path, body }) => [path, body]),
    [
      [
        "/me/notification-preferences",
        {
          preferences: [{ groupKey: "case_progress", channelKind: "email", cadence: "hourly" }],
          tracking: { enabled: false },
        },
      ],
      ["/me/preferences", { "notifications.product_news": true }],
    ],
  );
});

test("a new password goes with the current one, and without its repeat", async () => {
  const { sent, pushed } = renderScreen(<MyAccountScreen view="password" />);
  const fill = (label: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  await screen.findByLabelText(/^Current password/);
  fill(/^Current password/, "fixture");
  fill(/^New password/, "a longer one");
  fill(/^Repeat/, "a longer one");
  fireEvent.submit(document.querySelector("form")!);
  await waitFor(() => assert.equal(pushed.length, 1));
  assert.deepEqual(
    writes(sent).map(({ body }) => body),
    [{ currentPassword: "fixture", newPassword: "a longer one" }],
  );
});

/** Picks one entry of a row's menu, and says yes to what it asks. */
const choose = async (row: HTMLElement, entry: string, yes: string) => {
  fireEvent.keyDown(within(row).getByRole("button", { name: /^Actions for/ }), { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: entry }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: yes }));
};
const rowOf = async (text: string) =>
  (await screen.findAllByText(text)).map((one) => one.closest("tr")).find(Boolean)!;

test("another device is signed out from its row, and a support visit cannot be", async () => {
  const { sent } = renderScreen(account);
  await tab("Sessions");
  assert.ok(await screen.findByText("This device"));
  assert.ok(await screen.findByText("A support visit cannot be ended here"));
  const support = await rowOf("Support team");
  assert.ok(within(support).queryByRole("button", { name: /^Actions for/ }) === null);

  await choose(await rowOf("Safari on iOS"), "End this session", "End this session");
  assert.ok(await screen.findByText("Session ended"));
  await waitFor(() => assert.ok(screen.queryByText("Safari on iOS") === null));
  assert.deepEqual(
    writes(sent).map(({ method, path }) => [method, path]),
    [["DELETE", "/me/security/sessions/ses_2"]],
  );
});

test("what happened is told with where from, and a failed sign-in with why", async () => {
  renderScreen(account);
  await tab("Activity");
  assert.ok(await screen.findByText("Passkey added"));
  const failed = await rowOf("bad_password");
  assert.ok(within(failed).getByText("Failed"));
  assert.ok(within(failed).getByText("198.51.100.7"));
});

test("a passkey is removed, and every remembered browser is forgotten", async () => {
  const { sent } = renderScreen(account);
  await tab("Security");
  await choose(await rowOf("Work laptop"), "Remove", "Remove");
  assert.ok(await screen.findByText("You have no passkeys yet"));

  assert.ok(await rowOf("Chrome on Linux"));
  fireEvent.click(await screen.findByRole("button", { name: "Forget all" }));
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Forget all" }));
  assert.ok(await screen.findByText("No browser is remembered"));
  assert.deepEqual(
    writes(sent).map(({ method, path }) => [method, path]),
    [
      ["DELETE", "/me/security/webauthn/pk_1"],
      ["POST", "/me/security/trusted-devices/revoke-all"],
    ],
  );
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

test("the notification groups are called what the core calls them", async () => {
  renderScreen(<MyAccountScreen view="notifications" />, { locale: "fa" });
  assert.ok(await screen.findByText("پیشرفت پرونده"));
  assert.ok(screen.getByText("پیشرفت پرونده و مدارکی که بررسی شده‌اند."));
  assert.ok(screen.getByText("اجباری: برای امنیت حساب همیشه فرستاده می‌شود."));
});

test("a cadence is chosen only for a channel that is on", async () => {
  renderScreen(<MyAccountScreen view="notifications" />);
  const cadence = (await screen.findByLabelText("Email cadence")) as HTMLSelectElement;
  assert.equal(cadence.disabled, false);
  // The inbox gathers nothing, so it has no cadence to choose.
  assert.ok(screen.queryByLabelText("Inbox cadence") === null);
  fireEvent.click(screen.getByRole("checkbox", { name: "Case progress: Email" }));
  await waitFor(() => assert.equal(cadence.disabled, true));
});

test("the heading names the operator, their roles and whether a second step is on", async () => {
  renderScreen(account);
  assert.ok(await screen.findByText("Fixture Operator • operator@example.test"));
  // A role the installation has is named; one an operator made keeps its key.
  assert.ok(screen.getByText("Super admin"));
  assert.ok(screen.getByText("custom_desk"));
  // The fixture has a passkey and no app, which core counts as a second step.
  assert.ok(screen.getByText("Second step: on"));
});

test("the sessions tab counts the sessions", async () => {
  renderScreen(account);
  const sessions = await screen.findByRole("tab", { name: /^Sessions/ });
  await waitFor(() => assert.match(sessions.textContent ?? "", /\d/));
});

test("the organisation the panel works in is named, and left out when there is none", async () => {
  const sample = { id: "org_1", name: "Sample Store" };
  renderScreen(
    <WorkspaceStateProvider
      value={{ workspaces: [sample], state: { kind: "one", current: sample }, select: () => {} }}
    >
      {account}
    </WorkspaceStateProvider>,
  );
  assert.ok(await screen.findByText("Acting organisation"));
  assert.ok(screen.getByText("Sample Store"));
});

test("a panel in no organisation draws no row for one", async () => {
  renderScreen(account);
  await screen.findByText("Fixture Operator • operator@example.test");
  assert.ok(screen.queryByText("Acting organisation") === null);
});

test("the panel's language is one card per language, saved by its own button", async () => {
  const { sent } = renderScreen(account);
  const english = await screen.findByRole("radio", { name: /^English/ });
  assert.ok(screen.getByRole("radio", { name: /^فارسی/ }));
  const browser = screen.getByRole("radio", { name: /^Like the browser/ });
  // Nobody chose one, so the browser decides.
  assert.equal(browser.getAttribute("aria-checked"), "true");
  const save = screen.getByRole("button", { name: "Save" });
  assert.ok((save as HTMLButtonElement).disabled);
  fireEvent.click(english);
  fireEvent.click(save);
  assert.ok(await screen.findByText("Panel language saved"));
  assert.deepEqual(
    writes(sent).map(({ method, path, body }) => [method, path, body]),
    [["PATCH", "/admin/auth/me", { panelLocale: "en" }]],
  );
});

test("whether the account has a password is said beside the roles", async () => {
  renderScreen(account);
  // The row, beside the way to change it further down.
  await waitFor(() => assert.ok(screen.getAllByText("Password").length > 1));
  assert.ok((await screen.findAllByText("Set", { exact: true })).length > 0);
});

test("an account with no password says so", async () => {
  renderScreen(account, {
    answer: ({ path }) =>
      path === "/me/security/" ? { ok: true, status: 200, body: { hasPassword: false } } : null,
  });
  assert.ok((await screen.findAllByText("None", { exact: true })).length > 0);
  assert.ok(screen.queryByText("Set", { exact: true }) === null);
});

test("the sign-in address may break anywhere, so a phone never scrolls sideways for it", async () => {
  renderScreen(account);
  const address = await screen.findByText("operator@example.test", { selector: "bdi" });
  assert.ok(address.closest(".wrap-anywhere"));
});

/* ---- The name, the mobile and the address -------------------------------- */

/** One "Change" button for each of the address, the mobile and the password, in that order. */
const changeOf = async (what: "Sign-in email" | "Sign-in mobile") => {
  const buttons = await screen.findAllByRole("button", { name: "Change" });
  fireEvent.click(buttons[what === "Sign-in email" ? 0 : 1]!);
  return screen.findByRole("dialog");
};

test("the name is edited, and an emptied half is sent as nothing", async () => {
  const { sent } = renderScreen(account);
  fireEvent.click(await screen.findByRole("button", { name: "Edit name" }));
  const dialog = await screen.findByRole("dialog");
  const last = within(dialog).getByLabelText(/^Last name/) as HTMLInputElement;
  assert.equal(last.value, "Operator");
  fireEvent.change(last, { target: { value: " " } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.equal(writes(sent)[0]!.path, "/me/profile");
  assert.deepEqual(writes(sent)[0]!.body, { firstName: "Fixture", lastName: null });
});

test("an unverified mobile is proved with one code, asked for once", async () => {
  const { sent } = renderScreen(account);
  assert.ok(await screen.findByText("Your mobile is not verified"));
  fireEvent.click(screen.getByRole("button", { name: "Verify the number" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(await within(dialog).findByLabelText(/^Code/), { target: { value: "999999" } });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await within(dialog).findByText(/^That code is not valid/));
  fireEvent.change(within(dialog).getByLabelText(/^Code/), { target: { value: "۱۲۳۴۵۶" } });
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(screen.queryByText("Your mobile is not verified"), null));
  assert.deepEqual(
    writes(sent).map(({ path, body }) => [path, body]),
    [
      ["/me/profile/phone/code", undefined],
      ["/me/profile/phone/confirm", { code: "999999" }],
      ["/me/profile/phone/confirm", { code: "123456" }],
    ],
  );
});

test("a new mobile waits for its code, and the present one stays until then", async () => {
  const { sent } = renderScreen(account);
  const dialog = await changeOf("Sign-in mobile");
  fireEvent.change(await within(dialog).findByLabelText(/^New number/), {
    target: { value: "+98 912 000 0002" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByRole("dialog", { name: "Confirm the new mobile" }));
  assert.deepEqual(writes(sent)[0]!.body, { phone: "+989120000002" });
  fireEvent.click((await screen.findAllByRole("button", { name: "Close" })).at(-1)!);
  assert.ok(await screen.findByText("The new number waits for its code"));
});

test("a code that came too late says that nothing was changed", async () => {
  renderScreen(account, {
    answer: ({ path }) =>
      path === "/me/profile/phone/confirm"
        ? { ok: true, status: 200, body: { outcome: "expired", phone: null } }
        : null,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Verify the number" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(await within(dialog).findByLabelText(/^Code/), { target: { value: "123456" } });
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok(await screen.findByText("The code has expired"));
  assert.equal(screen.queryByText("Mobile verified"), null);
});

test("a pending address can be given up", async () => {
  const { sent } = renderScreen(account);
  const dialog = await changeOf("Sign-in email");
  fireEvent.change(within(dialog).getByLabelText(/^New email/), {
    target: { value: "new@example.test" },
  });
  fireEvent.submit(dialog.querySelector("form")!);
  fireEvent.click(await screen.findByRole("button", { name: "Cancel the email change" }));
  const ask = await screen.findByRole("alertdialog");
  fireEvent.click(within(ask).getByRole("button", { name: "Cancel the change" }));
  await waitFor(() =>
    assert.equal(screen.queryByText("Email change waiting for confirmation"), null),
  );
  assert.equal(writes(sent).at(-1)!.method, "DELETE");
  assert.equal(writes(sent).at(-1)!.path, "/me/profile/email");
});

test("the link in the email lands on what became of it, with the account's own address", async () => {
  window.history.replaceState(null, "", "/account?emailStatus=changed&email=evil@example.test");
  try {
    renderScreen(account);
    assert.ok(await screen.findByText("Your sign-in email changed"));
    assert.ok(screen.getByText(/for signing in from now on: operator@example\.test/));
    assert.equal(screen.queryByText("The link has expired"), null);
  } finally {
    window.history.replaceState(null, "", "/");
  }
});

/* ---- Push to this browser ------------------------------------------------ */

test("a browser that takes no push is told so, and its devices are still listed", async () => {
  const { sent } = renderScreen(account);
  await tab("Notifications");
  assert.ok(await screen.findByText("This browser cannot receive push."));
  await choose(await rowOf("Home laptop"), "Remove", "Remove");
  assert.ok(await screen.findByText("No device is registered yet"));
  assert.equal(writes(sent)[0]!.path, "/me/push-devices/psh_1");
});

test("this browser is registered on a press, with the instance's key", async () => {
  const subscribed: unknown[] = [];
  const undo = pushBrowser("granted", subscribed);
  try {
    const { sent } = renderScreen(account);
    await tab("Notifications");
    fireEvent.click(await screen.findByRole("button", { name: "Register this browser" }));
    const dialog = await screen.findByRole("dialog");
    assert.equal(subscribed.length, 0);
    fireEvent.change(await within(dialog).findByLabelText(/^Name/), {
      target: { value: "Front desk" },
    });
    fireEvent.submit(dialog.querySelector("form")!);
    assert.ok(await rowOf("Front desk"));
    assert.ok(await screen.findByText("This browser"));
    assert.equal(subscribed.length, 1);
    assert.deepEqual(writes(sent)[0]!.body, {
      endpoint: "https://push.example.test/1",
      keys: { p256dh: "k", auth: "a" },
      label: "Front desk",
    });
  } finally {
    undo();
  }
});

test("a browser that said no is told how to change its mind", async () => {
  const undo = pushBrowser("denied", []);
  try {
    const { sent } = renderScreen(account);
    await tab("Notifications");
    fireEvent.click(await screen.findByRole("button", { name: "Register this browser" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByLabelText(/^Name/);
    fireEvent.submit(dialog.querySelector("form")!);
    assert.ok(await screen.findByText("The browser said no"));
    assert.equal(writes(sent).length, 0);
  } finally {
    undo();
  }
});

/** A browser with push, which jsdom has none of. */
function pushBrowser(permission: string, subscribed: unknown[]): () => void {
  const pushManager = {
    getSubscription: () => Promise.resolve(null),
    subscribe: (options: unknown) => {
      subscribed.push(options);
      return Promise.resolve({
        toJSON: () => ({
          endpoint: "https://push.example.test/1",
          keys: { p256dh: "k", auth: "a" },
        }),
      });
    },
  };
  const worker = { pushManager };
  const put = (on: object, name: string, value: unknown) =>
    Object.defineProperty(on, name, { configurable: true, value });
  put(navigator, "serviceWorker", {
    register: () => Promise.resolve(worker),
    ready: Promise.resolve(worker),
  });
  put(window, "PushManager", class {});
  const notification = { requestPermission: () => Promise.resolve(permission) };
  put(window, "Notification", notification);
  put(globalThis, "Notification", notification);
  return () => {
    Reflect.deleteProperty(navigator, "serviceWorker");
    Reflect.deleteProperty(window, "PushManager");
    Reflect.deleteProperty(window, "Notification");
    Reflect.deleteProperty(globalThis, "Notification");
    window.localStorage.clear();
  };
}
