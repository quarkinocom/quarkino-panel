/**
 * A record page as the boards draw it: each block one card that opens with its
 * title and its actions as links, every chip beside the record's title, stat
 * cards one per row in the side column, and an email read as words.
 */
import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { screen, waitFor, within } from "@testing-library/react";

import { MyAccountScreen } from "../../src/screens/my-account/MyAccountScreen.tsx";
import { UsersScreen } from "../../src/screens/users/UsersScreen.tsx";
import { renderScreen } from "../support/screen.tsx";

const users = { permissions: ["users.*", "roles.*"] };

/** The card a heading opens: the nearest framed box around it. */
const cardOf = (heading: HTMLElement) => heading.closest(".rounded-surface") as HTMLElement | null;

test("a fields block's title and its action are inside its card, the action a link", async () => {
  renderScreen(<UsersScreen view="detail" params={{ id: "usr_negar" }} />, users);
  const title = await screen.findByRole("heading", { name: "Profile" });
  const card = cardOf(title);
  assert.ok(card, "the title is not inside a card");
  assert.ok(within(card).getByText("First name"), "the facts are not in the same card");
  const edit = within(card).getByRole("link", { name: /Edit/ });
  assert.match(edit.className, /text-primary/, "the action is not drawn as a link");
});

test("a list drawn by hand sits in one card under its title, with a line beneath it", async () => {
  renderScreen(<UsersScreen view="detail" params={{ id: "usr_negar" }} />, users);
  const title = await screen.findByRole("heading", { name: "Roles" });
  const card = cardOf(title);
  assert.ok(card, "the roles are not in a card");
  assert.match(title.parentElement!.className, /border-b/);
});

test("every chip of the record sits on the title's line", async () => {
  renderScreen(<UsersScreen view="detail" params={{ id: "usr_negar" }} />, users);
  const heading = await screen.findByRole("heading", { level: 1, name: "Negar Rezaei" });
  const line = heading.parentElement!;
  await waitFor(() => {
    const chips = line.querySelectorAll(".rounded-chip").length;
    assert.ok(chips > 1, `only ${chips} chip beside the title`);
  });
  const subtitle = heading.closest("header")!.querySelector("p");
  assert.equal(subtitle?.querySelector(".rounded-chip") ?? null, null);
});

test("an email in a fields block is words, not code", async () => {
  renderScreen(<UsersScreen view="detail" params={{ id: "usr_negar" }} />, users);
  const title = await screen.findByRole("heading", { name: "Profile" });
  await waitFor(() => assert.ok(within(cardOf(title)!).getByText(/@/)));
  const email = within(cardOf(title)!).getByText(/@/);
  assert.doesNotMatch(email.className, /font-mono/);
});

test("a block drawn in its own card takes the head into it, and draws it once", async () => {
  renderScreen(<MyAccountScreen view="account" />, {});
  const titles = await screen.findAllByRole("heading", { name: "You" });
  assert.equal(titles.length, 1);
  const card = cardOf(titles[0]!);
  assert.ok(card && within(card).getByText("First name"), "the head is not inside the card");
});
