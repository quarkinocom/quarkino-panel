import assert from "node:assert/strict";
import { test } from "node:test";

import {
  groupByDay,
  markReadBody,
  readInbox,
  readNotification,
  withRead,
} from "../../src/lib/notifications/types.ts";

test("nothing is passed through unread", () => {
  const item = readNotification({
    id: "n1",
    title: "Deploy finished",
    body: { nested: true },
    href: "/deployments/1",
    extra: "ignored",
  });

  assert.equal(item?.title, "Deploy finished");
  // A non-string body is absent, not rendered. This is the field that becomes
  // "[object Object]" in the chrome of the panel when a shape changes.
  assert.equal(item?.body, undefined);
  assert.equal("extra" in (item ?? {}), false);
});

test("a row with no id or no words is dropped, not rendered empty", () => {
  assert.equal(readNotification({ title: "No id" }), null);
  assert.equal(readNotification({ id: "n1" }), null);
  assert.equal(readNotification({ id: "n1", title: "   " }), null);
  assert.equal(readNotification("a string"), null);
});

test("an href is a same-origin path or it is nothing", () => {
  const href = (value: unknown) => readNotification({ id: "n", title: "t", href: value })?.href;

  assert.equal(href("/orders/1"), "/orders/1");
  // A notification is attacker-influenced text in many products, and an href
  // taken on trust is an open redirect wearing the panel's own chrome.
  assert.equal(href("https://evil.test/x"), undefined);
  // No colon in it, so a scheme test alone would have let it through.
  assert.equal(href("//evil.test/x"), undefined);
  assert.equal(href("javascript:alert(1)"), undefined);
  assert.equal(href("orders/1"), undefined);
});

test("unread is the default, so a shape change cannot silently empty the badge", () => {
  assert.equal(readNotification({ id: "a", title: "t" })?.read, false);
  assert.equal(readNotification({ id: "a", title: "t", read: true })?.read, true);
  assert.equal(readNotification({ id: "a", title: "t", readAt: "2026-08-31" })?.read, true);
  // "true" the string is not true.
  assert.equal(readNotification({ id: "a", title: "t", read: "true" })?.read, false);
});

test("the count is the server's, not the length of what arrived", () => {
  // The list is capped and the count is not; a badge that counts rows on
  // screen is wrong by however much the cap hid.
  const inbox = readInbox({ items: [{ id: "a", title: "t" }], unread: 12 });
  assert.equal(inbox.unread, 12);
  assert.equal(inbox.items.length, 1);

  // Only when the server sent no number at all.
  assert.equal(readInbox({ items: [{ id: "a", title: "t" }] }).unread, 1);
});

test("an unreadable response is an empty inbox, never a throw", () => {
  // A bell that crashes the header is worse than a bell with nothing in it.
  assert.deepEqual(readInbox(null), { items: [], unread: 0 });
  assert.deepEqual(readInbox("nope"), { items: [], unread: 0 });
  assert.deepEqual(readInbox({ items: "not an array" }), { items: [], unread: 0 });
  assert.equal(readInbox({ items: [{ bad: 1 }, { id: "a", title: "t" }] }).items.length, 1);
});

test("marking all is the same endpoint with no ids", () => {
  assert.deepEqual(markReadBody(), {});
  assert.deepEqual(markReadBody([]), {});
  assert.deepEqual(markReadBody(["a", "b"]), { ids: ["a", "b"] });
});

test("marking read decrements by what was actually unread", () => {
  const inbox = {
    items: [
      { id: "a", title: "A", read: false },
      { id: "b", title: "B", read: true },
      { id: "c", title: "C", read: false },
    ],
    unread: 2,
  };

  // Marking one that is already read changes nothing — the count must not
  // drift below what is true.
  assert.equal(withRead(inbox, ["b"]).unread, 2);
  assert.equal(withRead(inbox, ["a"]).unread, 1);
  assert.equal(withRead(inbox).unread, 0);
  assert.ok(withRead(inbox).items.every((item) => item.read));
});

test("grouping is by calendar day, and undated rows survive", () => {
  const items = [
    { id: "a", title: "A", read: false, at: "2026-08-31T23:50:00.000Z" },
    { id: "b", title: "B", read: false, at: "2026-08-31T01:10:00.000Z" },
    { id: "c", title: "C", read: false, at: "2026-08-30T12:00:00.000Z" },
    { id: "d", title: "D", read: false },
  ];
  const { days, undated } = groupByDay(items);

  assert.equal(days.length, 2);
  assert.equal(days[0].items.length, 2);
  // Dropping a row because one field was missing is how an operator misses the
  // one that mattered.
  assert.deepEqual(
    undated.map((item) => item.id),
    ["d"],
  );
});
