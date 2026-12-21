/**
 * What the contract says about each operation, and what the panel makes of it.
 *
 * The table is generated, so the first half holds the generator to the spec's
 * awkward corners and the second half holds the rules that read it.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import * as table from "../../src/lib/api/generated/quarkino-operations.ts";
import * as shell from "../../src/lib/api/generated/quarkino-shell-operations.ts";
import { covers, offerOf, type Operation } from "../../src/lib/api/operations.ts";

const operations: Operation[] = Object.values(table);

test("every operation is under its own name, and every list says where its rows are", () => {
  assert.ok(operations.length > 700, `only ${operations.length} operations`);
  for (const [name, operation] of Object.entries(table)) assert.equal(operation.id, name);

  const lists = operations.filter((operation) => operation.list);
  assert.ok(lists.length > 100, `only ${lists.length} lists`);
  for (const { id, list } of lists) {
    assert.ok(list!.itemsKey, `${id} does not say which key holds its rows`);
    assert.ok(
      !list!.sortable?.some((field) => field.startsWith("-")),
      `${id} sorts by a direction`,
    );
  }
});

test("what every page loads does not carry every screen's operations", () => {
  for (const [name, operation] of Object.entries(shell)) {
    assert.deepEqual(operation, (table as Record<string, Operation>)[name]);
  }
  // A module is shipped whole to every route that shares it.
  for (const directory of ["src/lib/api/react", "src/layout", "src/components"]) {
    for (const file of readdirSync(directory, { recursive: true, encoding: "utf8" })) {
      if (!/\.tsx?$/.test(file)) continue;
      assert.doesNotMatch(
        readFileSync(`${directory}/${file}`, "utf8"),
        /generated\/quarkino-operations"/,
        `${directory}/${file} hands every route the whole table`,
      );
    }
  }
});

test("a list whose answer holds two arrays names the one that is the list", () => {
  assert.equal(table.listBroadcasts.list.itemsKey, "broadcasts");
});

test("a list is ranged by the date it has, not by the one most lists have", () => {
  assert.deepEqual(table.listLinkCheckResults.list.range, { from: "checkedFrom", to: "checkedTo" });
  assert.equal("range" in table.listSettings.list, false);
});

/* ---- Covering ----------------------------------------------------------- */

test("a grant covers segment by segment, and never as a prefix", () => {
  assert.ok(covers("orders.view", "orders.view"));
  assert.ok(covers("content.*.edit", "content.article.edit"));
  assert.ok(!covers("content.*", "content.article.edit"));
  assert.ok(!covers("orders.vi", "orders.view"));
  assert.ok(!covers("orders.view", "orders.edit"));
});

test("a star in what is wanted asks for at least one type", () => {
  assert.ok(covers("content.article.view", "content.*.view"));
  assert.ok(!covers("content.article.view", "content.*.edit"));
});

test("a scope narrows the rows, not the right", () => {
  assert.ok(covers("orders.view:own", "orders.view"));
  assert.ok(covers("orders.view:all_orgs", "orders.view"));
  // Not a scope the backend knows, so not one to drop.
  assert.ok(!covers("orders.view:maybe", "orders.view"));
});

/* ---- Offering ----------------------------------------------------------- */

const op = (over: Partial<Operation>): Operation => ({
  id: "x",
  method: "GET",
  path: "/x",
  ...over,
});

test("each way the backend decides has its own answer", () => {
  const held = { capabilities: ["settings:manage"], permissions: ["orders.view:own"] };
  const permission = (name: string) => op({ access: { kind: "permission", permission: name } });
  const capability = (name: string) => op({ access: { kind: "capability", capability: name } });

  assert.equal(offerOf(permission("orders.view"), held), "yes");
  assert.equal(offerOf(permission("orders.edit"), held), "no");
  assert.equal(offerOf(permission("orders.view"), null), "no");
  assert.equal(offerOf(capability("settings:manage"), held), "yes");
  assert.equal(offerOf(capability("instance:manage"), held), "no");
  assert.equal(offerOf(op({ access: { kind: "target" } }), held), "ask-target");
  assert.equal(offerOf(op({ access: { kind: "session" } }), null), "yes");
  assert.equal(offerOf(op({}), null), "yes", "a silent contract is not a rule");
});

test("an experimental operation is offered only once somebody has accepted it", () => {
  const operation = op({ id: "tryIt", experimental: true, access: { kind: "session" } });
  assert.equal(offerOf(operation, null), "no");
  assert.equal(offerOf(operation, null, ["other"]), "no");
  assert.equal(offerOf(operation, null, ["tryIt"]), "yes");
});
