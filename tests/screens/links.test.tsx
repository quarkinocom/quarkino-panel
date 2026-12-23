/**
 * Addresses that lead elsewhere: what each form sends for the kind of target
 * chosen, and what is kept out of a request because sending it would be refused.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import "../support/no-charts.ts";
import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { answerChip, lastDays, linkState } from "../../src/screens/links/links.ts";
import { LinksScreen } from "../../src/screens/links/LinksScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

const all = { permissions: ["links.*", "content.*.*"] };
const writes = (sent: readonly RequestSpec[]) => sent.filter(({ method }) => method !== "GET");
const type = (field: HTMLElement, value: string) => {
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};
const submit = () => fireEvent.submit(document.querySelector("form")!);

/** A write from a bare button asks first, in the button's own word. */
const agree = async (name: string) =>
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name }));

test("a link that is off is paused, and one past its day is expired", () => {
  const now = Date.parse("2026-07-01T00:00:00Z");
  assert.equal(linkState({ enabled: true, expiresAt: null }, now), "live");
  assert.equal(linkState({ enabled: true, expiresAt: "2026-06-30T00:00:00Z" }, now), "expired");
  assert.equal(linkState({ enabled: false, expiresAt: "2026-06-30T00:00:00Z" }, now), "paused");
  assert.deepEqual(lastDays(3, now), ["2026-06-29", "2026-06-30", "2026-07-01"]);
});

test("an address that refuses robots is not said to be gone", () => {
  const reading = { words: (key: string) => key, locale: "en", money: () => "" };
  assert.deepEqual(answerChip({ statusCode: 403 }, reading), { label: "403", tone: "warning" });
  assert.deepEqual(answerChip({ statusCode: 404 }, reading), { label: "404", tone: "danger" });
  assert.equal(answerChip({ statusCode: null }, reading).label, "no-answer");
});

test("a rule is switched off in its row, and asks for no more than that", async () => {
  const { sent } = renderScreen(<LinksScreen view="redirects" />, all);
  const [on] = await screen.findAllByRole("switch", { name: "/old-page: Enabled" });
  fireEvent.click(on!);
  await agree("Pause");
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.match(writes(sent)[0]!.path, /red_1$/);
  assert.deepEqual(writes(sent)[0]!.body, { enabled: false });
});

test("an exact rule has no order, and a refused address is said on its field", async () => {
  const { sent } = renderScreen(<LinksScreen view="redirectForm" />, all);
  type(await screen.findByLabelText(/^Source path/), "/old-page");
  type(screen.getByLabelText(/^Target/), "/sale");
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    sourcePath: "/old-page",
    target: "/sale",
    statusCode: 301,
    enabled: true,
    note: null,
    matchKind: "exact",
  });
  assert.ok((await screen.findAllByText("There is already a rule for this address.")).length > 0);
});

test("a paused rule says what it stops, and is taken up again", async () => {
  const { sent } = renderScreen(<LinksScreen view="redirect" params={{ id: "red_4" }} />, all);
  assert.ok(await screen.findByRole("heading", { level: 1, name: "/winter-sale → /sale" }));
  assert.ok(screen.getByText("A paused exact rule also stops patterns"));
  assert.ok(screen.queryByRole("button", { name: "Pause" }) === null);
  fireEvent.click(screen.getByRole("button", { name: "Resume" }));
  await agree("Resume");
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, { enabled: true });
});

test("a broken address becomes a rule from its own row", async () => {
  const { sent } = renderScreen(<LinksScreen view="notFound" />, all);
  fireEvent.click((await screen.findAllByRole("button", { name: "/products/old-item" }))[0]!);
  const dialog = await screen.findByRole("dialog");
  type(within(dialog).getByLabelText(/^To/), "/shop/new-item");
  fireEvent.submit(dialog.querySelector("form")!);
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.match(writes(sent)[0]!.path, /nfp_1\/redirect$/);
  assert.deepEqual(writes(sent)[0]!.body, {
    target: "/shop/new-item",
    statusCode: 301,
    note: null,
  });
});

test("a check asks for its broken links alone, and one nothing answered says so", async () => {
  const { sent } = renderScreen(<LinksScreen view="check" params={{ id: "lcr_1" }} />, all);
  assert.ok((await screen.findAllByText("https://example.com/gone")).length > 0);
  assert.ok(screen.getAllByText("No answer").length > 0);
  const asked = sent.find(({ path }) => path.endsWith("/results"));
  assert.equal(asked?.query?.outcome, "BROKEN");
});

test("a new short link sends the target that was chosen, and a key only if there is one", async () => {
  const { sent, pushed } = renderScreen(<LinksScreen view="shortLinkForm" />, all);
  fireEvent.click(await screen.findByRole("radio", { name: /^An address/ }));
  type(await screen.findByLabelText(/^Target address/), "/sale");
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    targetType: "URL",
    targetUrl: "/sale",
    expiresAt: null,
    enabled: true,
    note: null,
  });
  await waitFor(() => assert.deepEqual(pushed, ["/content/links/short/shl_5"]));
});

test("a link to an entry is not sent without the entry, and only the target asked for is shown", async () => {
  const { sent } = renderScreen(<LinksScreen view="shortLinkForm" />, all);
  await screen.findByRole("radio", { name: /^An address/ });
  assert.ok(screen.queryByLabelText(/^Target address/) === null);
  submit();
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(writes(sent).length, 0);
  fireEvent.click(screen.getByRole("radio", { name: /^An address/ }));
  assert.ok(await screen.findByLabelText(/^Target address/));
});

test("a new note does not send the target again", async () => {
  const { sent } = renderScreen(<LinksScreen view="shortLinkEdit" params={{ id: "shl_1" }} />, all);
  type(await screen.findByDisplayValue("Fair poster"), "Spring poster");
  submit();
  await waitFor(() => assert.equal(writes(sent).length, 1));
  assert.deepEqual(writes(sent)[0]!.body, {
    expiresAt: "2099-03-30T20:29:00.000Z",
    enabled: true,
    note: "Spring poster",
  });
});

test("a paused link has a code only when that is asked for", async () => {
  const { sent } = renderScreen(<LinksScreen view="shortLink" params={{ id: "shl_4" }} />, all);
  fireEvent.click(await screen.findByRole("button", { name: "QR code" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.submit(dialog.querySelector("form")!);
  assert.ok((await within(dialog).findAllByText("This link is paused.")).length > 0);
  const asked = sent.find(({ path }) => path.endsWith("/qr"));
  assert.deepEqual(asked?.query, { size: "8", margin: "4", ecc: "M", includeInactive: "false" });
});

test("a short link's page counts its clicks, and its key is typed before it goes", async () => {
  const { sent, pushed } = renderScreen(
    <LinksScreen view="shortLink" params={{ id: "shl_1" }} />,
    all,
  );
  assert.ok(await screen.findByText("51 clicks in this window · 1,204 lifetime"));
  const menu = screen.getAllByRole("button").find((one) => one.getAttribute("aria-haspopup"))!;
  fireEvent.keyDown(menu, { key: "Enter" });
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = within(await screen.findByRole("alertdialog"));
  const forever = dialog.getByRole("button", { name: "Delete forever" }) as HTMLButtonElement;
  assert.ok(forever.disabled);
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: "spring" } });
  fireEvent.click(forever);
  await waitFor(() => assert.deepEqual(pushed, ["/content/links/short"]));
  assert.equal(writes(sent)[0]!.method, "DELETE");
});
