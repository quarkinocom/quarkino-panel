#!/usr/bin/env node
/**
 * Generates the typed client from the vendored OpenAPI spec, and reports how
 * much of it is actually typed.
 *
 * `node scripts/generate-api-types.mjs`           regenerates it
 * `node scripts/generate-api-types.mjs --check`   fails if the output is stale
 *
 * The coverage report is the part worth keeping. `data-layer` says a generated
 * client is the panel's defence against a moving contract — a breaking change
 * fails typecheck rather than surfacing in front of an operator. That is true
 * only for the operations whose responses carry a shape. Printing the number
 * means nobody reads "typed client" as "typed everywhere", and a drop in it is
 * a signal rather than a surprise.
 *
 * Beside the types it writes a table of values, which types cannot be: who may
 * call each operation, whether its shape is promised, and how its list is paged.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";

/**
 * The generator's CLI, resolved rather than assumed to be at
 * `./node_modules/openapi-typescript/bin/cli.js`.
 *
 * That literal path is correct in the checkout and wrong in every git
 * worktree, which is where this repo's parallel work actually happens: a
 * worktree has no `node_modules` of its own, and Node finds the package by
 * walking up to the checkout's — but only for a *resolved* specifier. A
 * cwd-relative string never gets that walk, so `npm run verify` died here on
 * `MODULE_NOT_FOUND` before a single gate had run.
 *
 * It goes through `package.json` and reads the `bin` field rather than
 * appending `bin/cli.js`: the package's `exports` map does not expose that
 * subpath, so resolving it directly fails even where the package is installed.
 */
const require = createRequire(import.meta.url);
const manifestPath = require.resolve("openapi-typescript/package.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const binField = manifest.bin;
const OPENAPI_CLI = resolve(
  dirname(manifestPath),
  typeof binField === "string" ? binField : binField["openapi-typescript"],
);

const SPECS = [
  {
    name: "quarkino",
    spec: "src/lib/api/specs/quarkino.openapi.json",
    out: "src/lib/api/generated/quarkino.ts",
    operations: "src/lib/api/generated/quarkino-operations.ts",
    // What every page asks, in a file of its own, so that the shell does not
    // hand every route the areas those operations are in.
    shell: {
      out: "src/lib/api/generated/quarkino-shell-operations.ts",
      ids: [
        "getAuthConfig",
        "getNavigation",
        "listMyNotifications",
        "markMyNotificationsRead",
        "saveNavigationPreferences",
      ],
    },
  },
];

const VERBS = new Set(["get", "post", "put", "patch", "delete"]);
const check = process.argv.includes("--check");

/** How many operations declare a success response with a shape to check against. */
function coverageOf(specPath) {
  const spec = JSON.parse(readFileSync(specPath, "utf8"));
  let operations = 0;
  let shaped = 0;
  let bodies = 0;
  let shapedBodies = 0;

  for (const methods of Object.values(spec.paths ?? {})) {
    for (const [verb, operation] of Object.entries(methods)) {
      if (!VERBS.has(verb) || typeof operation !== "object") continue;
      operations++;

      const success = Object.entries(operation.responses ?? {}).filter(([code]) =>
        String(code).startsWith("2"),
      );
      const hasShape = success.some(([, response]) => {
        const schema = response?.content?.["application/json"]?.schema;
        return Boolean(schema && (schema.properties || schema.$ref || schema.items));
      });
      if (hasShape) shaped++;

      if (verb === "get" || verb === "delete") continue;
      bodies++;
      const body = operation.requestBody?.content?.["application/json"]?.schema;
      if (body && (body.properties || body.$ref)) shapedBodies++;
    }
  }

  return {
    operations,
    shaped,
    bodies,
    shapedBodies,
    title: spec.info?.title,
    version: spec.info?.version,
  };
}

/**
 * The operations a signed-in operator's panel can call: its own, and the
 * reference data (countries and their provinces) a form picks places from. And
 * the two public answers that say what the instance has: its push key, and its
 * password's length.
 */
const PANEL_PATH = /^\/(?:(?:admin|me|reference)(?:\/|$)|config\/$|auth\/config$|realtime\/sse$)/;

/**
 * Where the records are, for a list whose answer holds more than one array.
 * The contract does not say which is the list, so a person has. A new one fails
 * the run rather than being guessed.
 */
const RECORDS = {
  "/admin/broadcasts/": "broadcasts",
  "/admin/labels/": "labels",
  "/admin/payments/methods": "methods",
  "/admin/reports/{key}": "rows",
  "/admin/reports/{key}/drill-through": "records",
  "/admin/service-clients/": "serviceClients",
  "/admin/settings/": "settings",
  "/admin/shipping/carriers": "carriers",
  "/admin/wallet/top-up-products/": "products",
};

/** Every value the table holds, from one spec. Throws on what it cannot read. */
function operationsOf(specPath) {
  const spec = JSON.parse(readFileSync(specPath, "utf8"));
  const deref = (node) => {
    let at = node;
    while (at?.$ref) {
      at = at.$ref
        .slice(2)
        .split("/")
        .reduce((from, key) => from[key], spec);
    }
    return at ?? {};
  };

  const found = [];
  for (const [path, methods] of Object.entries(spec.paths ?? {})) {
    if (!PANEL_PATH.test(path)) continue;
    for (const [verb, operation] of Object.entries(methods)) {
      if (!VERBS.has(verb)) continue;
      const id = operation.operationId;
      if (!/^[A-Za-z_$][\w$]*$/.test(id ?? "")) throw new Error(`${verb} ${path}: no usable id`);
      const access = accessOf(operation, `${verb} ${path}`);
      const file = answersFile(operation, deref);
      // A file is not a page of records, even when it takes a list's filters.
      const list = verb === "get" && !file ? listOf(path, operation, deref) : null;
      found.push({
        id,
        method: verb.toUpperCase(),
        path,
        ...(access ? { access } : {}),
        ...(operation["x-stability"] === "experimental" ? { experimental: true } : {}),
        ...instanceOnlyOf(operation, `${verb} ${path}`),
        ...(list ? { list } : {}),
        ...(file ? { file: true } : {}),
        ...(takesHeader(operation, "idempotency-key") ? { idempotent: true } : {}),
      });
    }
  }
  return found.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Whom it refuses for where they act, whatever they hold there. */
function instanceOnlyOf(operation, where) {
  const reach = operation["x-instance-only"];
  if (reach === undefined) return {};
  if (reach !== "all_orgs" && reach !== "root") {
    throw new Error(`${where}: unknown x-instance-only "${reach}"`);
  }
  return { instanceOnly: reach };
}

function accessOf(operation, where) {
  const kind = operation["x-authorization"];
  switch (kind) {
    case undefined:
      return null;
    case "permission":
      if (!operation["x-permission"]) throw new Error(`${where}: names no permission`);
      return { kind, permission: operation["x-permission"] };
    case "capability":
      if (!operation["x-capability"]) throw new Error(`${where}: names no capability`);
      return { kind, capability: operation["x-capability"] };
    case "target":
    case "session":
    case "public":
      return { kind };
    default:
      throw new Error(`${where}: unknown x-authorization "${kind}"`);
  }
}

const takesHeader = (operation, name) =>
  (operation.parameters ?? []).some(
    (one) => one.in === "header" && one.name.toLowerCase() === name,
  );

/**
 * Whether it answers a file. A type that is not JSON says so, unless the JSON
 * beside it is an object with properties: then the file is only another way to
 * ask. A lone JSON string is a CSV whose route names no type.
 */
function answersFile(operation, deref) {
  const content = deref(operation.responses?.["200"]).content ?? {};
  const json = content["application/json"];
  const shape = json && deref(json.schema);
  if (shape?.properties || Object.keys(content).length === 0) return false;
  return shape?.type === "string" || Object.keys(content).some((type) => !type.includes("json"));
}

/** How a paged list is asked for, or `null` for an operation that is not one. */
function listOf(path, operation, deref) {
  const query = new Map(
    (operation.parameters ?? [])
      .map(deref)
      .filter((parameter) => parameter.in === "query")
      .map((parameter) => [parameter.name, deref(parameter.schema)]),
  );
  const size = query.get("pageSize") ?? query.get("limit");
  if (!size) return null;
  const pagination = query.has("pageSize")
    ? "page-size"
    : query.has("cursor")
      ? "cursor"
      : "capped";

  const body = deref(operation.responses?.["200"]?.content?.["application/json"]?.schema);
  const arrays = Object.entries(body.properties ?? {})
    .filter(([, schema]) => [deref(schema).type].flat().includes("array"))
    .map(([key]) => key);
  const itemsKey = arrays.length === 1 ? arrays[0] : RECORDS[path];
  if (!arrays.includes(itemsKey)) {
    throw new Error(`get ${path}: which of [${arrays}] is the list? Say so in RECORDS.`);
  }

  // `name` and `-name` are one field in two directions.
  const sortable = [...new Set((query.get("sort")?.enum ?? []).map((v) => v.replace(/^-/, "")))];
  const days = rangeOf([...query.keys()]);
  // A range of instants, not of days: a bare day is refused.
  const range =
    days && query.get(days.from)?.format === "date-time" ? { ...days, instants: true } : days;
  return {
    pagination,
    itemsKey,
    ...(sortable.length ? { sortable } : {}),
    ...(query.has("q") ? { searchable: true } : {}),
    ...(range ? { range } : {}),
    ...(size.maximum ? { maxPageSize: size.maximum } : {}),
  };
}

/**
 * The two ends of a list's own date range: when it was created if it takes
 * that, and otherwise the first pair it declares, which is the date it is about.
 */
function rangeOf(names) {
  const pairs = names
    .filter((name) => /(?:^f|F)rom$/.test(name))
    .map((from) => ({ from, to: from.replace(/From$/, "To").replace(/^from$/, "to") }))
    .filter(({ to }) => names.includes(to));
  return pairs.find(({ from }) => from === "createdFrom") ?? pairs[0] ?? null;
}

const HEADER =
  "/** Generated by scripts/generate-api-types.mjs from the OpenAPI spec. Do not edit. */";

function operationsSource(operations, types) {
  return [
    HEADER,
    `import type { Operation } from "${types}";`,
    "",
    ...operations.map(
      (operation) =>
        `export const ${operation.id} = ${JSON.stringify(operation)} as const satisfies Operation;`,
    ),
    "",
  ].join("\n");
}

/** The part of the API an operation is about: `/admin/orders/{id}` is `orders`. */
function areaOf({ path }) {
  const [first, second] = path.split("/").filter(Boolean);
  return first === "admin" && second ? second : first;
}

/**
 * A file for each area, and one that names every operation from them.
 *
 * A bundler keeps a module whole for all the routes that share it: with the
 * table in one file, each route carried the operations of every screen there
 * is. A screen still imports from the one file; what reaches the browser is
 * the areas it asks.
 */
function operationFiles(file, operations) {
  const directory = file.replace(/quarkino-operations\.ts$/, "operations");
  const areas = Map.groupBy(operations, areaOf);
  const names = [...areas.keys()].toSorted();
  return new Map([
    ...names.map((area) => [
      `${directory}/${area}.ts`,
      operationsSource(areas.get(area), "../../operations.ts"),
    ]),
    [
      file,
      [
        HEADER,
        ...names.map((area) => {
          const ids = areas.get(area).map(({ id }) => `  ${id},`);
          return `export {\n${ids.join("\n")}\n} from "./operations/${area}.ts";`;
        }),
        "",
      ].join("\n"),
    ],
  ]);
}

let stale = 0;
const rows = [];

for (const { name, spec, out, operations, shell } of SPECS) {
  const before = check ? readFileSync(out, "utf8") : null;

  execFileSync(process.execPath, [OPENAPI_CLI, spec, "-o", out], {
    stdio: ["ignore", "ignore", "inherit"],
  });

  if (check && readFileSync(out, "utf8") !== before) {
    stale++;
    console.error(`  ${out} is stale. Run: npm run api:types`);
    writeFileSync(out, before);
  }

  const all = operationsOf(spec);
  const asked = shell.ids.map((id) => {
    const found = all.find((operation) => operation.id === id);
    if (!found) throw new Error(`The shell asks for ${id}, which ${spec} does not have.`);
    return found;
  });
  const files = operationFiles(operations, all);
  files.set(shell.out, operationsSource(asked, "../operations.ts"));
  const directory = join(dirname(operations), "operations");
  // An area the contract has dropped leaves no file behind.
  const left = (existsSync(directory) ? readdirSync(directory) : [])
    .map((name) => `${directory}/${name}`)
    .filter((file) => !files.has(file));
  if (check) {
    const wrong = [...files]
      .filter(([file, source]) => !existsSync(file) || readFileSync(file, "utf8") !== source)
      .map(([file]) => file);
    for (const file of [...wrong, ...left]) {
      stale++;
      console.error(`  ${file} is stale. Run: npm run api:types`);
    }
  } else {
    mkdirSync(directory, { recursive: true });
    for (const file of left) rmSync(file);
    for (const [file, source] of files) writeFileSync(file, source);
  }

  const c = coverageOf(spec);
  rows.push({ name, ...c, lines: readFileSync(out, "utf8").split("\n").length });
}

const pct = (part, whole) => (whole === 0 ? "—" : `${Math.round((part / whole) * 100)}%`);
console.log("\n  spec        operations   typed 2xx      typed body     generated");
for (const r of rows) {
  console.log(
    `  ${r.name.padEnd(10)}  ${String(r.operations).padStart(10)}   ` +
      `${`${r.shaped} (${pct(r.shaped, r.operations)})`.padEnd(13)}  ` +
      `${`${r.shapedBodies} (${pct(r.shapedBodies, r.bodies)})`.padEnd(13)}  ` +
      `${r.lines} lines`,
  );
}

if (stale) {
  console.error(`\n${stale} generated file(s) out of date with their spec.\n`);
  process.exit(1);
}
console.log(check ? "\n  generated types are current.\n" : "\n  regenerated.\n");
