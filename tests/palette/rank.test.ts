import assert from "node:assert/strict";
import { test } from "node:test";

import {
  EMPTY_USAGE,
  RECENT_LIMIT,
  groupItems,
  rankItems,
  withUse,
  type PaletteItem,
} from "../../src/lib/palette/types.ts";

const item = (id: string, label: string, extra: Partial<PaletteItem> = {}): PaletteItem => ({
  id,
  kind: "destination",
  label,
  group: "nav",
  ...extra,
});

const ITEMS = [
  item("users", "Users"),
  item("user-roles", "User roles"),
  item("active", "Active users"),
  item("settings", "Settings"),
];

test("a row that does not match is gone, not sorted last", () => {
  const ranked = rankItems(ITEMS, "user");
  // Users before User roles: both are prefix matches, and the shorter label is
  // the one with less text around what was typed. Alphabetical order put them
  // the other way round, which is a rule about the letter after "user" rather
  // than about the match.
  assert.deepEqual(
    ranked.map((entry) => entry.id),
    ["users", "user-roles", "active"],
  );
});

test("typing the whole name of a thing puts that thing first", () => {
  assert.equal(rankItems(ITEMS, "users")[0].id, "users");
});

test("use breaks a tie, and does not beat a better match", () => {
  const usage = { counts: { active: 40 }, recent: ["active"] };

  // `active` is used forty times and is still not first: "users" is an exact
  // match on what was typed. Recency that outranks the match is a palette that
  // ignores what the operator is typing.
  assert.equal(rankItems(ITEMS, "users", usage)[0].id, "users");

  // Within one tier it decides. Both of these are substring matches.
  const tied = rankItems([item("a", "Deploy log"), item("b", "Deploy plan")], "deploy", {
    counts: {},
    recent: ["b"],
  });
  assert.equal(tied[0].id, "b");
});

test("an empty term is every item, ordered by use", () => {
  const usage = { counts: { settings: 2 }, recent: ["active", "settings"] };
  const ranked = rankItems(ITEMS, "", usage);

  assert.equal(ranked.length, ITEMS.length);
  // Recency first, then frequency, then something stable.
  assert.deepEqual(
    ranked.slice(0, 2).map((entry) => entry.id),
    ["active", "settings"],
  );
});

test("Persian matches whichever way either side was spelled", () => {
  const fa = [item("users", "کاربران"), item("orders", "فهرست")];
  assert.equal(rankItems(fa, "كاربران")[0].id, "users");
});

test("keywords match but are never the label", () => {
  const ranked = rankItems([item("audit", "History", { keywords: ["audit", "log"] })], "audit");
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].label, "History");
});

test("groups keep the order their best row earned", () => {
  const mixed = [
    item("a", "Alpha", { group: "one" }),
    item("b", "Beta", { group: "two" }),
    item("c", "Gamma", { group: "one" }),
  ];
  assert.deepEqual(
    groupItems(mixed).map((entry) => entry.group),
    ["one", "two"],
  );
  assert.equal(groupItems(mixed)[0].items.length, 2);
});

test("recents are a shortlist, not a history", () => {
  let usage = EMPTY_USAGE;
  for (let n = 0; n < RECENT_LIMIT + 4; n += 1) usage = withUse(usage, `item-${n}`);

  assert.equal(usage.recent.length, RECENT_LIMIT);
  assert.equal(usage.recent[0], `item-${RECENT_LIMIT + 3}`);

  // Using something again moves it, it does not duplicate it.
  usage = withUse(usage, "item-9");
  assert.equal(usage.recent[0], "item-9");
  assert.equal(usage.recent.filter((id) => id === "item-9").length, 1);
  assert.equal(usage.counts["item-9"], 2);
});

/**
 * Every rule decides the order whatever order the items arrive in.
 *
 * The tests above hand the ranker items already in the order they expect, so a
 * comparator that answered "the other one first" for every pair still passed
 * them — four such mutants survived, one per rule. Every permutation of the
 * input is ranked here, and each must produce the same answer.
 */
test("the order is decided by the rules, never by the order items arrive in", () => {
  const candidates = [
    item("substring", "Show deploy"), // substring match
    item("prefix-long", "Deploy plans"), // prefix, longer label
    item("prefix-short", "Deploy log"), // prefix, shorter label
    item("prefix-frequent", "Deploy queue"), // prefix, used more often
    item("prefix-recent", "Deploy runs"), // prefix, used most recently
    item("exact", "Deploy"), // exact match
  ];
  const usage = {
    counts: { "prefix-frequent": 5, "prefix-recent": 1 },
    recent: ["prefix-recent"],
  };
  const expected = [
    "exact", // a better match wins, whatever its use
    "prefix-recent", // then recency
    "prefix-frequent", // then frequency
    "prefix-short", // then the shorter label
    "prefix-long",
    "substring", // and a worse match is last, however short
  ];

  const permutations = (list: PaletteItem[]): PaletteItem[][] =>
    list.length <= 1
      ? [list]
      : list.flatMap((first, index) =>
          permutations([...list.slice(0, index), ...list.slice(index + 1)]).map((rest) => [
            first,
            ...rest,
          ]),
        );

  for (const order of permutations(candidates)) {
    assert.deepEqual(
      rankItems(order, "deploy", usage).map((entry) => entry.id),
      expected,
      `arrived as ${order.map((entry) => entry.id).join(", ")}`,
    );
  }
});
