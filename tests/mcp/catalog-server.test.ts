/**
 * The catalogue MCP server, over a real handshake.
 *
 * The server is spawned as a child process and spoken to the way a client
 * speaks to it — JSON-RPC over stdio, newline-framed — rather than by
 * importing its handlers. The protocol is the part that can silently break:
 * a handler that returns the right object is useless if `initialize` never
 * answers, and importing the module would prove the handler while skipping
 * the only thing a client depends on.
 *
 * The last test is the one that matters most. It proves the server cannot
 * drift from the repo: a component added to `src/components/ui/` and left out
 * of the index is *reported as missing*, not quietly answered around.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, readFileSync, cpSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { converse, HANDSHAKE, INITIALIZED, call, textOf } from "./server.ts";

/* ---- The handshake ---------------------------------------------------- */

test("completes an initialize handshake and lists its tools", async () => {
  const replies = await converse([
    HANDSHAKE,
    INITIALIZED,
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
  ]);

  const init = replies.find((reply) => reply.id === 1)?.result;
  assert.equal(init?.protocolVersion, "2025-06-18", "must echo a protocol version it supports");
  assert.ok(init?.capabilities, "must declare capabilities");

  const listed = replies.find((reply) => reply.id === 2)?.result?.tools as Array<{
    name: string;
    inputSchema: unknown;
  }>;
  assert.deepEqual(listed.map((tool) => tool.name).sort(), [
    "catalog_get",
    "catalog_list",
    "catalog_search",
    "catalog_status",
    "panel_guide",
    "panel_recipe",
    "panel_rules",
  ]);
  for (const tool of listed) assert.ok(tool.inputSchema, `${tool.name} has no inputSchema`);
});

test("a notification draws no reply, and an unknown method is a JSON-RPC error", async () => {
  const replies = await converse([
    HANDSHAKE,
    INITIALIZED,
    { jsonrpc: "2.0", id: 9, method: "tools/nonsense" },
  ]);
  // Two requests carried an id; the notification must not have produced a third.
  assert.equal(replies.length, 2);
  assert.equal(replies.find((reply) => reply.id === 9)?.error?.code, -32601);
});

/* ---- What it answers -------------------------------------------------- */

test("search finds a component from a description rather than its name", async () => {
  const replies = await converse([
    HANDSHAKE,
    call(2, "catalog_search", { query: "a way to pick one of several options", limit: 8 }),
    call(3, "catalog_search", { query: "spreadsheet macro recorder" }),
  ]);

  const found = textOf(replies, 2);
  // The worked example in `component-catalog`, asserted rather than admired.
  for (const expected of ["Select", "Combobox", "RadioGroup"]) {
    assert.match(
      found,
      new RegExp(`\\*\\*${expected}\\*\\*`),
      `search did not surface ${expected}`,
    );
  }

  // Nothing found must read as an answer, not a failure — otherwise an agent
  // treats "we do not have one" as "the tool is broken" and builds anyway.
  const nothing = textOf(replies, 3);
  assert.match(nothing, /Nothing in the catalogue matches/);
  assert.match(nothing, /src\/catalog\/meta\.ts/, "must say what makes a new component done");
});

test("get returns the full contract, including a copy-pasteable example", async () => {
  const replies = await converse([
    HANDSHAKE,
    call(2, "catalog_get", { name: "Button" }),
    call(3, "catalog_get", { name: "Buton" }),
  ]);

  const entry = textOf(replies, 2);
  assert.match(entry, /import \{ Button \} from "@\/components\/ui\/button";/);
  assert.match(entry, /When NOT to use it:/);
  assert.match(entry, /States: .*loading/);
  assert.match(entry, /```tsx/, "the example must be fenced so it can be pasted");
  assert.match(entry, /Skills: /, "an entry links back to the skills that govern it");
  assert.match(entry, /Catalogue page: \/catalog\/Button/);

  // A near miss suggests, rather than only refusing.
  const missed = replies.find((reply) => reply.id === 3)?.result;
  assert.equal(missed?.isError, true);
  assert.match(String(missed?.content?.[0]?.text), /Did you mean: .*Button/);
});

test("list covers the whole inventory, and can be narrowed to one kind", async () => {
  const replies = await converse([
    HANDSHAKE,
    call(2, "catalog_list"),
    call(3, "catalog_list", { kind: "layout" }),
  ]);

  const index = JSON.parse(readFileSync("public/catalog.json", "utf8")) as {
    entries: Array<{ name: string; kind: string }>;
  };
  const all = textOf(replies, 2);
  assert.match(all, new RegExp(`^${index.entries.length} components\\.`));
  for (const entry of index.entries) {
    assert.ok(all.includes(`- ${entry.name} — `), `${entry.name} missing from the listing`);
  }

  const layout = textOf(replies, 3);
  assert.doesNotMatch(layout, /### primitive/, "a narrowed listing must not include other kinds");
});

/* ---- Staleness -------------------------------------------------------- */

test("status reports when the index was generated", async () => {
  const replies = await converse([HANDSHAKE, call(2, "catalog_status")]);
  const status = textOf(replies, 2);
  assert.match(status, /formatVersion: 1/);
  assert.match(status, /entries: \d+ \(/);
  assert.match(status, /Index generated \d{4}-\d{2}-\d{2}T/);
});

/**
 * The property the whole design rests on: a component added to the repo and
 * not regenerated is *reported*, not silently absent from every answer. This
 * is checked from content — a file with no entry — because mtimes are
 * worthless: a fresh clone stamps every file at checkout time, and a
 * timestamp rule would cry stale on every CI run.
 */
test("an unregenerated index is reported as stale, on every answer", async () => {
  const sandbox = mkdtempSync(join(tmpdir(), "catalog-mcp-"));
  try {
    mkdirSync(join(sandbox, "scripts"), { recursive: true });
    mkdirSync(join(sandbox, "public"), { recursive: true });
    mkdirSync(join(sandbox, "src/components/ui"), { recursive: true });
    // Both, because the server no longer carries its own copy of the
    // not-a-primitive list — the gate and the server read one module, after
    // the two copies disagreed the moment a component with internals landed.
    for (const script of ["catalog-mcp.mjs", "catalog-rules.mjs", "panel-knowledge.mjs"]) {
      cpSync(join("scripts", script), join(sandbox, "scripts", script));
    }
    cpSync("public/catalog.json", join(sandbox, "public/catalog.json"));
    cpSync("src/components/ui", join(sandbox, "src/components/ui"), { recursive: true });

    const fresh = await converse([HANDSHAKE, call(2, "catalog_status")], { root: sandbox });
    assert.doesNotMatch(textOf(fresh, 2), /STALE/, "an in-step index must not claim to be stale");

    writeFileSync(join(sandbox, "src/components/ui/sparkline-gauge.tsx"), "export {};\n");
    const stale = await converse([HANDSHAKE, call(2, "catalog_status"), call(3, "catalog_list")], {
      root: sandbox,
    });
    assert.match(textOf(stale, 2), /STALE/);
    assert.match(textOf(stale, 2), /sparkline-gauge/);
    // Every answer carries it, not just the one that was asked about freshness.
    assert.match(textOf(stale, 3), /STALE/);
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
});

/** `formatVersion` exists so a consumer can refuse rather than guess. */
test("refuses an index whose format version it does not implement", async () => {
  const sandbox = mkdtempSync(join(tmpdir(), "catalog-mcp-"));
  try {
    mkdirSync(join(sandbox, "scripts"), { recursive: true });
    mkdirSync(join(sandbox, "public"), { recursive: true });
    mkdirSync(join(sandbox, "src/components/ui"), { recursive: true });
    // Both, because the server no longer carries its own copy of the
    // not-a-primitive list — the gate and the server read one module, after
    // the two copies disagreed the moment a component with internals landed.
    for (const script of ["catalog-mcp.mjs", "catalog-rules.mjs", "panel-knowledge.mjs"]) {
      cpSync(join("scripts", script), join(sandbox, "scripts", script));
    }
    const index = JSON.parse(readFileSync("public/catalog.json", "utf8"));
    writeFileSync(
      join(sandbox, "public/catalog.json"),
      JSON.stringify({ ...index, formatVersion: 2 }),
    );

    const replies = await converse([HANDSHAKE, call(2, "catalog_get", { name: "Button" })], {
      root: sandbox,
    });
    const refusal = replies.find((reply) => reply.id === 2)?.result;
    assert.equal(refusal?.isError, true);
    assert.match(String(refusal?.content?.[0]?.text), /formatVersion 2[\s\S]*implements 1/);
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
});

/* ---- The handbook ----------------------------------------------------- */

/**
 * `panel_guide` is the one tool whose subject is not the catalogue, and it is
 * here for the reader the catalogue cannot help: a session that has just
 * opened a fork and does not yet know what a fork is allowed to do. Served
 * from `docs/` rather than embedded, so it cannot disagree with the file a
 * person reads.
 */
test("hands over the fork handbook, and names what it has when asked for anything else", async () => {
  const replies = await converse([
    HANDSHAKE,
    call(2, "panel_guide"),
    call(3, "panel_guide", { document: "no-such-guide.md" }),
  ]);

  const guide = textOf(replies, 2);
  // What the panel owns and what stays true are what a new session needs first.
  assert.match(guide, /what the panel owns/i);
  assert.match(guide, /what stays true/i);
  // And how it relates to the base it came from.
  assert.match(guide, /standalone/i);
  assert.match(guide, /upstream/i);

  const missing = replies.find((reply) => reply.id === 3)?.result;
  assert.equal(missing?.isError, true);
  // Naming what is there rather than only what is not: the caller guessed a
  // filename, and a listing is the answer that ends the guessing.
  assert.match(String(missing?.content?.[0]?.text), /FORK\.md/);
});

/**
 * The handshake said *seventy-nine components* for every session between the
 * catalogue passing a hundred and this test existing, because a count written
 * into source is the one figure `check-counts.mjs` cannot hold — that scanner
 * checks the documentation against the tree, and this was neither.
 *
 * The fork half is the same defect one step out: the base's first question is
 * *does this component already exist*, and a fork's, on day one, is *what am I
 * supposed to do with all this*. `.base-version` is what tells them apart, and
 * it is the same file three scanners read for the same reason.
 */
test("the handshake counts the index it reads, and says something else in a fork", async () => {
  const sandbox = mkdtempSync(join(tmpdir(), "catalog-mcp-"));
  try {
    mkdirSync(join(sandbox, "scripts"), { recursive: true });
    mkdirSync(join(sandbox, "public"), { recursive: true });
    mkdirSync(join(sandbox, "src/components/ui"), { recursive: true });
    mkdirSync(join(sandbox, "docs"), { recursive: true });
    for (const script of ["catalog-mcp.mjs", "catalog-rules.mjs", "panel-knowledge.mjs"]) {
      cpSync(join("scripts", script), join(sandbox, "scripts", script));
    }
    cpSync("src/components/ui", join(sandbox, "src/components/ui"), { recursive: true });
    cpSync("docs/FORK.md", join(sandbox, "docs/FORK.md"));

    const index = JSON.parse(readFileSync("public/catalog.json", "utf8"));
    const trimmed = { ...index, entries: index.entries.slice(0, 3) };
    writeFileSync(join(sandbox, "public/catalog.json"), JSON.stringify(trimmed));

    const base = await converse([HANDSHAKE], { root: sandbox });
    const asBase = String(base.find((reply) => reply.id === 1)?.result?.instructions);
    // Three, because that is what this index holds — not a number somebody typed.
    assert.match(asBase, /holds 3 of them/);
    assert.doesNotMatch(asBase, /panel_guide/);

    writeFileSync(join(sandbox, ".base-version"), "0000000\n");
    const fork = await converse([HANDSHAKE], { root: sandbox });
    const asFork = String(fork.find((reply) => reply.id === 1)?.result?.instructions);
    assert.match(asFork, /panel_guide/);
    // Still a catalogue server. The fork sentence is added, never substituted.
    assert.match(asFork, /catalog_search/);
  } finally {
    rmSync(sandbox, { recursive: true, force: true });
  }
});
