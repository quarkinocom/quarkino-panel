import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  ROOT,
  loadRecipes,
  loadRules,
  skillExists,
  skillSection,
} from "../../scripts/panel-knowledge.mjs";
import { converse, HANDSHAKE, call, textOf } from "./server.ts";

/**
 * `panel_rules` and `panel_recipe` serve data, and the data is held to
 * the tree here — the catalogue gate's bargain, one surface over. A rule that
 * names a skill heading nobody wrote hands an agent nothing; a recipe that
 * names a component the catalogue does not have hands it an instruction to
 * build one that may already exist under another name.
 */

const catalogue = new Set(
  (
    JSON.parse(readFileSync(join(ROOT, "public", "catalog.json"), "utf8")) as {
      entries: { name: string }[];
    }
  ).entries.map((entry) => entry.name),
);

test("every rule names a skill section that exists, and has something in it", () => {
  const missing: string[] = [];
  for (const [topic, entry] of Object.entries(loadRules())) {
    for (const [skill, heading] of entry.sections) {
      const text = skillSection(skill, heading);
      if (text === null || text.split("\n").length < 3)
        missing.push(`${topic}: ${skill} › ${heading}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("the issue's topics are all there", () => {
  const topics = Object.keys(loadRules());
  for (const wanted of ["rtl", "numbers", "tokens", "radius", "forms"]) {
    assert.ok(topics.includes(wanted), `no ${wanted} topic`);
  }
});

test("every recipe names only catalogued components, real skills, and an example the base has", () => {
  const problems: string[] = [];
  for (const [screen, recipe] of Object.entries(loadRecipes())) {
    for (const name of recipe.components)
      if (!catalogue.has(name)) problems.push(`${screen}: ${name} is not in the catalogue`);
    for (const skill of recipe.skills)
      if (!skillExists(skill)) problems.push(`${screen}: no skill ${skill}`);
    // A fork deletes src/demo/, and the server says so there; in the base the
    // path has to be real.
    if (
      recipe.example &&
      !existsSync(join(ROOT, ".base-version")) &&
      !existsSync(join(ROOT, recipe.example))
    )
      problems.push(`${screen}: ${recipe.example} is gone`);
    if (recipe.layout.length === 0 || recipe.avoid.length === 0)
      problems.push(`${screen}: a recipe with nothing to say`);
  }
  assert.deepEqual(problems, []);
});

test("the four screens the issue asked for are recipes", () => {
  const screens = Object.keys(loadRecipes());
  for (const wanted of ["list", "detail", "settings", "form"])
    assert.ok(screens.includes(wanted), `no ${wanted} recipe`);
});

test("the server serves them, and says so when asked for one it does not have", async () => {
  const replies = await converse([
    HANDSHAKE,
    call(2, "panel_rules", { topic: "radius" }),
    call(3, "panel_rules", {}),
    call(4, "panel_recipe", { screen: "list" }),
    call(5, "panel_recipe", { screen: "spreadsheet" }),
  ]);
  const radius = textOf(replies, 2);
  assert.match(radius, /## The corner language/);
  assert.match(radius, /rounded-control/, "the section's own words, not a summary of them");
  assert.match(textOf(replies, 3), /\*\*rtl\*\*/);
  const list = textOf(replies, 4);
  assert.match(list, /- DataTable/);
  assert.match(list, /src\/demo\/lists\/UsersList\.tsx/);
  assert.match(
    JSON.stringify(replies.find((reply) => reply.id === 5)),
    /No recipe .{0,4}spreadsheet/,
  );
});
