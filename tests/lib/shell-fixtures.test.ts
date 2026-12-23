import assert from "node:assert/strict";
import test from "node:test";

import { answerShell, fixtureNavigation } from "../../src/lib/api/fixtures/shell.ts";
import {
  getNavigation,
  listMyNotifications,
  markMyNotificationsRead,
} from "../../src/lib/api/generated/quarkino-operations.ts";
import type { RequestSpec } from "../../src/lib/api/transport.ts";
import { fromServerNavigation, navLeaves } from "../../src/lib/navigation/registry.ts";

/** The fixture shell answers what the backend answers, so the panel reads one shape. */
const ask = (operation: { method: string; path: string }, body?: unknown) =>
  answerShell({ method: operation.method, path: operation.path, body } as RequestSpec, "en");

test("the menu has every destination once, pinned ones in their own group", () => {
  const sections = fromServerNavigation(fixtureNavigation("en"));
  assert.equal(sections[0].pinned, true);
  const keys = navLeaves(sections).map((entry) => entry.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(keys.length > 50);
});

test("the two languages are the same tree in different words", () => {
  const en = fixtureNavigation("en");
  const fa = fixtureNavigation("fa");
  const paths = (tree: typeof en) => tree.groups.flatMap((group) => group.items.map((i) => i.path));
  assert.deepEqual(paths(en), paths(fa));
  for (const group of fa.groups) assert.match(group.label, /\p{Script=Arabic}/u);
});

test("reading a notice takes it off the count", () => {
  const unread = () => (ask(listMyNotifications)?.body as { unreadCount: number }).unreadCount;
  const before = unread();
  assert.ok(before > 0);
  assert.equal(ask(markMyNotificationsRead, { ids: ["n1"] })?.ok, true);
  assert.equal(unread(), before - 1);
  ask(markMyNotificationsRead);
  assert.equal(unread(), 0);
});

test("a path that is not the shell's is left to the next fixture", () => {
  assert.ok(ask(getNavigation));
  assert.equal(ask({ method: "GET", path: "/somewhere/else" }), null);
});

test("a pin kept by the fixture moves the entry to the pinned group, and none leaves no group", () => {
  const save = (pinned: string[]) =>
    answerShell(
      { method: "PUT", path: "/admin/navigation/preferences", body: { pinned } } as RequestSpec,
      "en",
    );
  try {
    save(["people.users"]);
    const groups = fixtureNavigation("en").groups;
    assert.deepEqual(
      groups[0]!.items.map(({ key }) => key),
      ["people.users"],
    );
    assert.ok(
      !groups.slice(1).some((group) => group.items.some(({ key }) => key === "people.users")),
    );
    save([]);
    assert.notEqual(fixtureNavigation("en").groups[0]!.key, "pinned");
  } finally {
    save(["commerce.orders", "content.entries", "people.users"]);
  }
});
