/**
 * Reading a string-literal union out of TypeScript source, as text.
 *
 * A union is erased before anything can run, so a scanner written in plain
 * JavaScript cannot ask what `CatalogState` allows — which is why
 * `scripts/catalog-rules.mjs` carries `CATALOG_STATES`, a second copy of the
 * same list kept in step by hand. The copy is a real answer to a real
 * constraint; keeping it in step by hand is not, and it has already gone wrong
 * once, while `confirmed` was being added.
 *
 * This is the technique `scripts/check-messages.mjs` already uses for a key it
 * cannot execute: read the source and take the fact out of the text. It lives
 * under `tests/` rather than under `scripts/` because only a test needs it —
 * `catalog-rules.mjs` is imported by `catalog-mcp.mjs`, which the MCP server
 * launches as **plain `node`** with no type stripping, so anything that module
 * reaches for has to survive that launch.
 *
 * ## Why the union is not simply derived from the array
 *
 * `export type CatalogState = (typeof CATALOG_STATES)[number]` would delete
 * the duplication outright, and it does not work here. `CATALOG_STATES` lives
 * in a `.mjs` with no `as const` available to it, so TypeScript infers
 * `string[]` and the union collapses to `string` — every typo in every entry
 * would then typecheck. Declaring the tuple in a `.d.mts` sidecar to fix that
 * is a third hand-kept copy of the same list. And the inverse — one `.ts`
 * module both sides import — is what the MCP launch above refuses.
 *
 * So: two declarations, and a test that reads both.
 *
 * ## What this handles, and what it does not
 *
 * Comments and string literals, because the real declarations interleave both
 * — `CatalogState` carries a JSDoc block between two of its members. **Not**
 * regular-expression literals: a `/` here is division. That is safe for the
 * declaration files this is pointed at and would not be for arbitrary source,
 * which is why every function below names what it is looking for and throws
 * when it cannot find it. A parity check that quietly finds nothing and passes
 * is the failure it exists to catch, wearing a different hat.
 */

/** Comments out, string literals intact. See the caveat above about regexes. */
export function stripComments(source: string): string {
  let out = "";
  let i = 0;

  while (i < source.length) {
    const two = source.slice(i, i + 2);

    if (two === "//") {
      while (i < source.length && source[i] !== "\n") i++;
      continue;
    }

    if (two === "/*") {
      i += 2;
      while (i < source.length && source.slice(i, i + 2) !== "*/") i++;
      i += 2;
      // A space, not nothing: `type A =/**/"x"` must not become `type A ="x"`
      // for the next regex to read, and joining two tokens is how a stripper
      // invents syntax that was never written.
      out += " ";
      continue;
    }

    const quote = source[i];
    if (quote === '"' || quote === "'" || quote === "`") {
      out += quote;
      i++;
      while (i < source.length) {
        if (source[i] === "\\") {
          out += source.slice(i, i + 2);
          i += 2;
          continue;
        }
        out += source[i];
        i++;
        if (source[i - 1] === quote) break;
      }
      continue;
    }

    out += source[i];
    i++;
  }

  return out;
}

/** Every double- or single-quoted literal, in the order written. */
function stringLiterals(fragment: string): string[] {
  return [...fragment.matchAll(/"([^"\\]*)"|'([^'\\]*)'/g)].map((match) => match[1] ?? match[2]);
}

function members(fragment: string, what: string): string[] {
  const found = stringLiterals(fragment);
  if (found.length === 0) {
    throw new Error(`${what} holds no string literals. Has it stopped being a union?`);
  }
  return found;
}

/**
 * The string literals of `export type <name> = …;`.
 *
 * Every literal in the declaration, rather than the members of a bare union,
 * so `Extract<CatalogState, "filled" | "invalid">` reads as the two it names.
 * The two shapes this repo writes are the only two it has to understand.
 */
export function typeAliasUnion(source: string, name: string): string[] {
  const stripped = stripComments(source);
  const opener = new RegExp(String.raw`\bexport\s+type\s+${name}\b[^=]*=`).exec(stripped);
  if (!opener) {
    throw new Error(
      `No \`export type ${name}\` in this source. Renamed, or moved — either way the ` +
        `parity check is no longer looking at anything.`,
    );
  }

  const rest = stripped.slice(opener.index + opener[0].length);
  const end = rest.indexOf(";");
  if (end === -1) {
    throw new Error(`\`export type ${name}\` is never terminated.`);
  }

  return members(rest.slice(0, end), `type ${name}`);
}

/**
 * The string literals of one property of `export interface <name> { … }`.
 *
 * `CatalogOverlay["open"]` is a union that never got a name of its own, and
 * `OVERLAY_GESTURES` is its hand-kept twin. Braces are counted rather than
 * parsed, which is sound for an interface of primitives and unions and is
 * stated here so the next reader knows the limit before they point it at a
 * mapped type.
 */
export function interfacePropertyUnion(source: string, name: string, property: string): string[] {
  const stripped = stripComments(source);
  const opener = new RegExp(String.raw`\bexport\s+interface\s+${name}\b[^{]*\{`).exec(stripped);
  if (!opener) {
    throw new Error(`No \`export interface ${name}\` in this source.`);
  }

  let depth = 1;
  let i = opener.index + opener[0].length;
  const start = i;
  while (i < stripped.length && depth > 0) {
    if (stripped[i] === "{") depth++;
    if (stripped[i] === "}") depth--;
    i++;
  }
  if (depth !== 0) {
    throw new Error(`\`export interface ${name}\` is never closed.`);
  }

  const body = stripped.slice(start, i - 1);
  const field = new RegExp(String.raw`\b${property}\s*\??\s*:`).exec(body);
  if (!field) {
    throw new Error(`\`${name}\` has no property \`${property}\`.`);
  }

  const rest = body.slice(field.index + field[0].length);
  const end = rest.indexOf(";");
  if (end === -1) {
    throw new Error(`\`${name}.${property}\` is never terminated.`);
  }

  return members(rest.slice(0, end), `${name}.${property}`);
}

/** One side of a parity check: a list, and how to name it in a failure. */
export interface Declaration {
  label: string;
  members: readonly string[];
}

/**
 * Two declarations of one list, held to each other.
 *
 * As sets, deliberately, not as sequences. The two are written in the same
 * order today and a reader diffing them wants that, but a reordering is not a
 * way to be wrong and a gate that reports one is a gate somebody switches off.
 * A **repeat** is a way to be wrong — it is what a hand-merged list looks like
 * when both sides of a conflict were taken — and set comparison alone cannot
 * see it, so it is checked separately.
 */
export function parity(left: Declaration, right: Declaration): string[] {
  const failures: string[] = [];

  for (const side of [left, right]) {
    const seen = new Set<string>();
    for (const member of side.members) {
      if (seen.has(member)) failures.push(`${side.label} lists "${member}" twice.`);
      seen.add(member);
    }
  }

  const pairs: [Declaration, Declaration][] = [
    [left, right],
    [right, left],
  ];
  for (const [has, lacks] of pairs) {
    const other = new Set(lacks.members);
    for (const member of has.members) {
      if (other.has(member)) continue;
      failures.push(
        `${has.label} has "${member}" and ${lacks.label} does not. The two are one list ` +
          `written twice, and this is the way that goes wrong.`,
      );
    }
  }

  return failures;
}
