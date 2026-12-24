/**
 * A form that is the page: it opens on what was wrong when it is refused, and
 * it asks before a link takes the operator away from what they typed.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { CampaignsScreen } from "../../src/screens/campaigns/CampaignsScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

const as = { permissions: ["coupons.*", "currencies.list"] };

test("a link away from a changed form asks first, and leaves only when told to", async () => {
  const { pushed } = renderScreen(<CampaignsScreen view="form" />, as);
  fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: "Summer" } });
  const away = document.createElement("a");
  away.href = "/elsewhere";
  away.textContent = "Elsewhere";
  document.body.append(away);
  fireEvent.click(away);
  const dialog = await screen.findByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Stay on the page" }));
  await waitFor(() => assert.ok(screen.queryByRole("alertdialog") === null));
  assert.deepEqual(pushed, []);
  fireEvent.click(away);
  fireEvent.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: "Leave without saving",
    }),
  );
  await waitFor(() => assert.deepEqual(pushed, ["/elsewhere"]));
  away.remove();
});

test("an untouched form lets a link go without asking", async () => {
  renderScreen(<CampaignsScreen view="form" />, as);
  await screen.findByLabelText(/^Name/);
  const away = document.createElement("a");
  away.href = "/elsewhere";
  // jsdom does not navigate; this only keeps it from saying so.
  away.addEventListener("click", (event) => event.preventDefault());
  document.body.append(away);
  const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
  away.dispatchEvent(event);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.ok(screen.queryByRole("alertdialog") === null);
  away.remove();
});

test("a refused page form says at the top which fields are wrong, and takes focus there", async () => {
  const { sent } = renderScreen(<CampaignsScreen view="form" />, as);
  await screen.findByLabelText(/^Name/);
  fireEvent.submit(document.querySelector("form")!);
  const summary = await screen.findByRole("group", { name: /problems? with this form/ });
  assert.equal(document.activeElement, summary);
  assert.ok(within(summary).getAllByRole("link").length > 0);
  assert.ok(sent.every(({ method }) => method === "GET"));
});
