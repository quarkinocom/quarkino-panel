/**
 * Which clicks leave the page. Everything else about the guard is a
 * listener; this is the judgement, and a wrong answer either traps an operator
 * behind a dialog for a new tab or lets a half-filled panel go unasked.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { leavingHref } from "../../src/hooks/useLeaveGuard.ts";

const click = (
  over: Partial<
    Record<"button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "defaultPrevented", unknown>
  > = {},
) =>
  ({
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    ...over,
  }) as Parameters<typeof leavingHref>[0];

const link = (href: string, target = "", download = false) => ({
  href,
  target,
  hasAttribute: (name: string) => name === "download" && download,
});

const HERE = "http://panel.test/settings?tab=a#profile";

test("another page in the panel is leaving", () => {
  assert.equal(leavingHref(click(), link("http://panel.test/users"), HERE), "/users");
  assert.equal(leavingHref(click(), link("/orders?page=2#x", ""), HERE), "/orders?page=2#x");
});

test("the same page with another query is not leaving: the page stays mounted", () => {
  // A selected record or a tab kept in the URL. The App Router re-renders the
  // same page for it, so whatever has been typed is still there afterwards —
  // and asking would put a dialog in front of every row of a list.
  assert.equal(leavingHref(click(), link("/settings?tab=b"), HERE), null);
  assert.equal(leavingHref(click(), link("/settings"), HERE), null);
});

test("a jump within the page, a new tab, a download, a modified click or another origin is not", () => {
  assert.equal(leavingHref(click(), link("/settings?tab=a#security"), HERE), null);
  assert.equal(leavingHref(click(), link("/users", "_blank"), HERE), null);
  assert.equal(leavingHref(click(), link("/report.csv", "", true), HERE), null);
  assert.equal(leavingHref(click({ metaKey: true }), link("/users"), HERE), null);
  assert.equal(leavingHref(click({ ctrlKey: true }), link("/users"), HERE), null);
  assert.equal(leavingHref(click({ button: 1 }), link("/users"), HERE), null);
  assert.equal(leavingHref(click(), link("https://elsewhere.test/"), HERE), null);
  assert.equal(leavingHref(click({ defaultPrevented: true }), link("/users"), HERE), null);
});
