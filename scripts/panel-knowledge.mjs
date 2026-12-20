/**
 * The pure half of `panel_rules` and `panel_recipe`: where the data
 * lives and how a skill section is read out of its file.
 *
 * Its own module because `catalog-mcp.mjs` starts serving stdin the moment it
 * is imported, and the gate that holds this data to the tree
 * (`tests/mcp/panel-knowledge.test.ts`) has to read it without starting a
 * server. Plain JavaScript for the reason `catalog-rules.mjs` is: `.mcp.json`
 * launches the server as plain `node`.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKILLS_DIR = join(ROOT, ".claude", "skills");

export const loadRules = () =>
  JSON.parse(readFileSync(join(ROOT, "scripts", "panel-rules.json"), "utf8")).topics;

export const loadRecipes = () =>
  JSON.parse(readFileSync(join(ROOT, "scripts", "panel-recipes.json"), "utf8")).screens;

/**
 * One `## ` section of a skill, heading included, up to the next `## `.
 *
 * Read when it is asked for, on `panel_guide`'s bargain: the rules an agent is
 * handed are the file's own words, so they cannot drift from the file. `null`
 * for a heading the file no longer has — which the gate turns into a failure,
 * and the server into a sentence saying so.
 */
export function skillSection(skill, heading) {
  const path = join(SKILLS_DIR, skill, "SKILL.md");
  if (!existsSync(path)) return null;
  const lines = readFileSync(path, "utf8").split("\n");
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  if (start === -1) return null;
  let end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
  if (end === -1) end = lines.length;
  return lines.slice(start, end).join("\n").trim();
}

/** Whether a skill exists at all, for a recipe's list of skills. */
export const skillExists = (skill) => existsSync(join(SKILLS_DIR, skill, "SKILL.md"));
