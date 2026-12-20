/**
 * The route list is derived, and this is what makes that claim worth anything.
 *
 * The accessibility sweep had opened two of the thirteen routes this
 * panel serves, and nothing said so — a gate aimed where the defect is not
 * reports a pass in exactly the same words as a gate that looked. The fix is a
 * derivation rather than a list, and a derivation has its own failure mode: it
 * can stop finding things and go quiet.
 *
 * So the properties held here are the ones that would catch that.
 *
 *  - **Every extractor throws rather than returning `[]`**, the rule
 *    `state-union-parity.test.ts` and `check-messages.mjs` both follow.
 *  - **Every route is swept or excluded by name**, and an exclusion naming a
 *    file the router does not have fails — `a11y-suppressions`' terms, one
 *    level up from a rule.
 *  - **The session comes from `src/proxy.ts`**, and getting it backwards is
 *    silent: a signed-in visitor to `/signin` is redirected to the dashboard,
 *    so the sweep would audit a page it never loaded.
 *
 * This is a `node --test` file rather than a Playwright one so `npm test`
 * catches a broken derivation without starting a browser — and because the
 * sweep that consumes it cannot check its own input.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { repoRoot } from "../support/files.ts";
import { absentRoutes, appRoutes, readGuard, sessionFor } from "../../e2e/app-routes.ts";
import { authConfig } from "../../src/config/auth.ts";
import { ROUTE_EXCLUSIONS } from "../../e2e/a11y-suppressions.ts";

const ROUTES = appRoutes(repoRoot);
/** What the guard is held against: every route there is, switched on or not. */
const EVERY = [...ROUTES, ...absentRoutes(repoRoot)];

test("the derivation finds the routes that exist", () => {
  const paths = ROUTES.map((route) => route.path).filter((path) => path !== null);

  // A sample rather than the whole list, which would make this test a second
  // copy of the router. These are the shapes — the root, a route inside a
  // nested group, and one outside `(admin)` entirely.
  for (const expected of ["/", "/catalog", "/signin"]) {
    assert.ok(paths.includes(expected), `${expected} is not in ${paths.join(", ")}`);
  }
  // Route groups contribute nothing to a URL, so no derived path may name one.
  for (const path of paths) assert.doesNotMatch(path as string, /[()]/);
});

test("a tree with no routes throws rather than sweeping nothing", () => {
  const root = mkdtempSync(join(tmpdir(), "routes-"));
  mkdirSync(join(root, "src/app"), { recursive: true });
  writeFileSync(
    join(root, "src/proxy.ts"),
    'const PROTECTED = ["/"];\nconst PUBLIC = ["/signin"];',
  );

  assert.throws(() => appRoutes(root), /No routes found/);
});

test("a guard whose shape moved throws rather than signing everything in", () => {
  const root = mkdtempSync(join(tmpdir(), "guard-"));
  mkdirSync(join(root, "src"), { recursive: true });

  writeFileSync(join(root, "src/proxy.ts"), "export function proxy() {}");
  assert.throws(() => readGuard(root), /const PROTECTED = \[` is gone/);

  writeFileSync(join(root, "src/proxy.ts"), "const PROTECTED = [];\nconst PUBLIC = [];");
  assert.throws(() => readGuard(root), /is empty/);
});

test("public beats protected, and unlisted is public", () => {
  const guard = { protectedPaths: ["/", "/profile"], publicPaths: ["/signin"] };

  assert.equal(sessionFor("/profile", guard), "in");
  assert.equal(sessionFor("/", guard), "in");
  // `/` is protected as an exact match only, or every path in the panel would
  // be — which is the mistake `isProtected` special-cases and this mirrors.
  assert.equal(sessionFor("/signin", guard), "out");
  assert.equal(sessionFor("/anything-nobody-listed", guard), "out");
});

test("the guard this repo actually ships puts the two auth routes signed out", () => {
  // The defect that made this issue possible, stated as a test: the `a11y`
  // project carries `storageState`, and a signed-in visitor to `/signin` is
  // redirected. Sweeping it with a session measures the dashboard.
  const byPath = new Map(EVERY.map((route) => [route.path, route.session]));
  assert.equal(byPath.get("/signin"), "out");
  assert.equal(byPath.get("/signup"), "out");
  assert.equal(byPath.get("/"), "in");
  assert.equal(byPath.get("/catalog"), "in");
});

test("every route with an address is named by the guard", () => {
  /**
   * The rule an earlier issue exists for, and the reason it has to be a rule rather than a
   * habit: **the only thing the guard says about a route nobody listed is that
   * it is public**, and nothing said that out loud. `/users`, `/products` and
   * `/orders` were added in `f3a5855`, were in neither array, and a signed-out
   * visitor reached all three.
   *
   * The sweep could not report it because the sweep is **derived from the same
   * two arrays**. `sessionFor` mirrors `proxy.ts` exactly, so it agreed: all
   * three were audited signed *out*, they rendered from fixtures, and the
   * accessibility run went green on its first try. A derivation cannot check
   * its own input, which is the reason this whole module's extractors live
   * under `node --test` rather than inside the sweep.
   *
   * So the check is here, on the file system rather than on the derivation:
   * every route that *has* an address must be named by one of the two lists,
   * and being in neither is not a default any more, it is a build failure.
   *
   * A route with no address — a dynamic segment, `not-found.tsx` — is out of
   * scope by construction: it cannot be matched by a prefix list either, and it
   * is already held by the exclusions test below.
   */
  const guard = readGuard(repoRoot);
  const named = (path: string) =>
    [...guard.protectedPaths, ...guard.publicPaths].some((prefix) =>
      prefix === "/" ? path === "/" : path === prefix || path.startsWith(`${prefix}/`),
    );

  const unnamed = EVERY.filter((route) => route.path !== null && !named(route.path));

  assert.deepEqual(
    unnamed.map((route) => `${route.path}  (${route.file})`),
    [],
    "this route is in neither PROTECTED nor PUBLIC in src/proxy.ts, so a signed-out visitor " +
      "reaches it and the accessibility sweep will audit it signed out — add it to whichever " +
      "list it belongs in. Being in neither is not a decision.",
  );

  // And the mirror image, on the same terms as every other list in this
  // repository: a guard entry naming a route that no longer exists is a hole
  // somebody will widen. Prefixes are allowed to cover several routes, so what
  // is checked is that each entry covers *something*.
  const addressed = EVERY.map((route) => route.path).filter((path) => path !== null);
  const covers = (prefix: string) =>
    addressed.some((path) =>
      prefix === "/" ? path === "/" : path === prefix || path.startsWith(`${prefix}/`),
    );

  const stale = [...guard.protectedPaths, ...guard.publicPaths].filter((prefix) => !covers(prefix));
  assert.deepEqual(
    stale,
    [],
    "src/proxy.ts guards a path src/app does not serve — the route moved or went away and " +
      "the entry stayed",
  );
});

test("every route is swept or excluded by name, and no exclusion outlives its route", () => {
  const files = new Set(ROUTES.map((route) => route.file));
  const excluded = new Set(ROUTE_EXCLUSIONS.map((exclusion) => exclusion.file));

  const stale = ROUTE_EXCLUSIONS.filter((exclusion) => !files.has(exclusion.file));
  assert.deepEqual(
    stale.map((exclusion) => exclusion.file),
    [],
    "an exclusion names a route src/app does not have — the route moved and the hole stayed",
  );

  // A route with no address the sweep can reach — no path of its own and no
  // probe standing in for one — has to be excluded deliberately rather than
  // dropped by a filter nobody reads.
  const unaddressable = ROUTES.filter(
    (route) => route.path === null && route.probe === undefined && !excluded.has(route.file),
  );
  assert.deepEqual(
    unaddressable.map((route) => route.file),
    [],
    "this route has no URL the sweep can derive and no exclusion saying why — add one to " +
      "ROUTE_EXCLUSIONS in e2e/a11y-suppressions.ts with a reason and what covers it instead",
  );

  // And every exclusion has to say something.
  for (const exclusion of ROUTE_EXCLUSIONS) {
    assert.ok(exclusion.reason.length > 40, `${exclusion.file} needs a real reason`);
  }
});

test("a route the config switches off is not swept, and the derivation agrees with the config", () => {
  /**
   * `/signup` is a `page.tsx` that answers 404 unless `src/config/auth.ts`
   * switches registration on. The sweeps request what `appRoutes` returns, so
   * if the two disagreed the accessibility sweep would audit `not-found.tsx`
   * under the sign-up form's name. The derivation reads the switch as source
   * text; this reads it as a value, and the two must say the same thing.
   */
  const off = absentRoutes(repoRoot).map((route) => route.path);
  const swept = ROUTES.map((route) => route.path);
  if (authConfig.selfRegistration === false) {
    assert.deepEqual(off, ["/signup"]);
    assert.ok(!swept.includes("/signup"));
  } else {
    assert.deepEqual(off, []);
    assert.ok(swept.includes("/signup"));
  }
});

test("a switch whose shape moved throws rather than sweeping a 404", () => {
  const root = mkdtempSync(join(tmpdir(), "switch-"));
  mkdirSync(join(root, "src/app/signup"), { recursive: true });
  mkdirSync(join(root, "src/config"), { recursive: true });
  writeFileSync(join(root, "src/app/signup/page.tsx"), "export default function Page() {}");
  writeFileSync(
    join(root, "src/proxy.ts"),
    'const PROTECTED = ["/"];\nconst PUBLIC = ["/signup"];',
  );

  writeFileSync(join(root, "src/config/auth.ts"), "export const authConfig = {};");
  assert.throws(() => appRoutes(root), /selfRegistration: false/);

  // A comment quoting the switch is not the switch.
  writeFileSync(
    join(root, "src/config/auth.ts"),
    "// selfRegistration: false\nexport const authConfig = { selfRegistration: { termsUrl: '' } };",
  );
  assert.deepEqual(
    appRoutes(root).map((route) => route.path),
    ["/signup"],
  );
  assert.deepEqual(absentRoutes(root), []);

  writeFileSync(
    join(root, "src/config/auth.ts"),
    "export const authConfig = { selfRegistration: false };",
  );
  assert.deepEqual(appRoutes(root), []);
  assert.deepEqual(
    absentRoutes(root).map((route) => route.path),
    ["/signup"],
  );
});
