/**
 * The bundle budget: what `bundle-report.mjs --check` holds a build to.
 *
 * Split from the report because the report needs a build and a server and the
 * judgement needs neither. `tests/gates/bundle-budget.test.ts` holds the rules
 * here against made-up measurements, and `check-counts.mjs` reads the ceilings
 * so `performance-budget` cannot quote different ones.
 *
 * **The gate is per route, because that is what the standard measures.** What
 * a person waits for is the JavaScript one page needs before it can paint —
 * its First Load JS — and that is what the common rules of thumb are written
 * in: about 170 KB of compressed critical-path JavaScript a page (web.dev), and
 * about 200 KB of First Load JS a route for a Next.js app. Every chunk of every
 * route added together is not a figure anybody budgets: no visitor downloads it,
 * and it grows by a few hundred bytes on every page whenever a component every
 * page renders changes. Until 2026-12-22 it was the headline gate here, at 1300
 * KB and then overridden up to 1600 KB, while every route started at 393–469 KB.
 * It is still measured and printed; it decides nothing.
 *
 * Three rules:
 *
 * - **The route ceiling**, absolute. Any one route's First Load JS, gzipped,
 *   set a little above the heaviest operator route as measured. A ratchet: it
 *   comes down as the routes do, towards `ROUTE_TARGET_KB`, and never goes up
 *   without an override that names the route and how far.
 * - **The chunk ceiling.** A chunk past it is fine if no route's first load
 *   fetches it (it was `dynamic()`-imported, which is the point); otherwise
 *   each route that does has to say so.
 * - **Route growth**, against the committed baseline: 20 KB a route without a
 *   written reason, because importing something another route already loads
 *   adds to this route while the build as a whole grows by nothing.
 *
 * A ceiling override must say how far it goes (`upToKb`), and a growth
 * override is **spent** by the `bundle:update` that records the growth.
 */

/** A single chunk past this must be `dynamic()`-imported. */
export const CHUNK_CEILING_KB = 100;
/**
 * Growth of one route's First Load JS past this needs a written reason.
 *
 * Demonstrated with a vector map: `/blank` gained **69.4 KB** of First Load JS
 * while the build's total grew by nothing at all.
 */
export const ROUTE_GROWTH_KB = 20;
/**
 * Any one route's First Load JS, gzipped: the primary gate.
 *
 * Set on 2026-12-22 just above the heaviest operator route as measured, after
 * the shell stopped loading every form field and every screen's messages.
 * A route that has to go past it gets a `route-ceiling:<route>` override with
 * an `upToKb`. Lower it as the routes come down; do not raise it.
 */
export const ROUTE_CEILING_KB = 445;
/**
 * Where the ceiling is going: the standard's figure for a route's First Load
 * JS. Not enforced: the framework alone, React and Next's runtime, is about
 * 150 KB of it (`/_global-error` measures 148.6 KB). Each lowering of the
 * ceiling is a step towards it.
 */
export const ROUTE_TARGET_KB = 200;
/** Below this, a difference is noise: a hash change, a comment, a reorder. */
export const NOISE_KB = 0.5;

const kb = (bytes) => bytes / 1024;
const fmt = (bytes) => `${kb(bytes).toFixed(1)} KB`;
const sign = (n) => (n > 0 ? `+${n.toFixed(1)}` : n.toFixed(1));

/**
 * Everything the build breaks, as sentences.
 *
 * `now` is a measurement — `{ largest, routes }`, and a total that is only
 * reported — and `before` the committed baseline, or `null` where there is
 * none yet. The ceilings are judged either way: they need nothing to compare
 * against.
 */
export function problems(now, before, baseline = "performance-baseline.json") {
  const found = [];
  const overrides = before?.overrides ?? [];
  /** A growth override excuses the step it was written for, and is spent after. */
  const excused = (kind) => overrides.find((o) => o.kind === kind && !o.spent);
  /** A ceiling is excused only as far as its override says. */
  const excusedUpTo = (kind, bytes) =>
    overrides.some((o) => o.kind === kind && typeof o.upToKb === "number" && kb(bytes) <= o.upToKb);

  // The chunk ceiling is the skill's sentence: *100 KB, or it is dynamic()-
  // imported.* A chunk no route's initial HTML names is loaded on demand and
  // passes on those terms, needing no override. One a route loads at first
  // paint is paid by everybody who opens that route, so each such route has
  // to say so. A measurement from before routes were recorded is judged as
  // eager, because nothing says otherwise.
  for (const chunk of now.largest) {
    if (kb(chunk.bytes) <= CHUNK_CEILING_KB) continue;
    const eager = chunk.routes ?? ["(unknown)"];
    const unexcused = eager.filter((route) => !excusedUpTo(`chunk-ceiling:${route}`, chunk.bytes));
    if (unexcused.length === 0) continue;
    found.push(
      `${chunk.file} is ${fmt(chunk.bytes)} gzipped, past the ${CHUNK_CEILING_KB} KB ceiling, and ` +
        `the first load of ${unexcused.join(", ")} fetches it.\n` +
        `      dynamic()-import what it holds, or add a "chunk-ceiling:<route>" override with a ` +
        `reason and an "upToKb" to ${baseline}.`,
    );
  }

  for (const [route, bytes] of Object.entries(now.routes)) {
    if (kb(bytes) <= ROUTE_CEILING_KB || excusedUpTo(`route-ceiling:${route}`, bytes)) continue;
    found.push(
      `${route} loads ${fmt(bytes)} of First Load JS, past the ${ROUTE_CEILING_KB} KB ceiling.\n` +
        `      Every visitor to it pays this before it paints. dynamic()-import what it does ` +
        `not need at once, or add a "route-ceiling:${route}" override with a reason and an "upToKb".`,
    );
  }

  if (!before) return found;

  for (const [route, bytes] of Object.entries(now.routes)) {
    const was = before.routes?.[route];
    if (was === undefined) continue;
    const routeGrowth = kb(bytes - was);
    if (routeGrowth > ROUTE_GROWTH_KB && !excused(`route:${route}`)) {
      found.push(
        `${route} gained ${sign(routeGrowth)} KB of First Load JS, past the ` +
          `${ROUTE_GROWTH_KB} KB budget.\n` +
          `      A route can gain weight while the total does not — importing something another ` +
          `route already loads.`,
      );
    }
  }

  return found;
}

/**
 * What the build changed without breaking anything: the routes whose weight
 * moved from the committed baseline.
 *
 * Said, not failed. A stale baseline is bookkeeping, not a regression: the
 * ceilings and the growth budget above still fail the build. Failing it here
 * made every queued pull request that touched a page invalidate the next one's
 * baseline, so each had to be measured and merged alone. The gate keeps the
 * measured file as an artifact; commit it when the drift is worth a line.
 */
export function notices(now, before) {
  if (!before) return [];
  const found = [];
  // Stale when any route moved, or a route came or went. Keyed on routes, not
  // on the total: the total moves by a few hundred bytes a page whenever
  // something every page renders changes, and says nothing about which.
  const moved = Object.entries(now.routes).filter(([route, bytes]) => {
    const was = before.routes?.[route];
    return was === undefined || Math.abs(kb(bytes - was)) > NOISE_KB;
  });
  const gone = Object.keys(before.routes ?? {}).filter((route) => !(route in now.routes));
  if (moved.length > 0 || gone.length > 0) {
    const named = [...moved.map(([route]) => route), ...gone].slice(0, 5).join(", ");
    found.push(
      `The baseline is stale: ${moved.length + gone.length} route(s) differ from it (${named}` +
        `${moved.length + gone.length > 5 ? ", …" : ""}).\n` +
        `      Run \`npm run bundle:update\` and commit it, so the change is a line in the diff ` +
        `somebody reviews.`,
    );
  }

  return found;
}

/**
 * The overrides a new baseline carries: every growth override marked spent.
 *
 * A growth override exists to let one step through, and `bundle:update` is the
 * moment that step becomes the baseline — after it, the next step is measured
 * from the new figure and owes its own reason. Kept rather than deleted, so the
 * file still says why the figure is what it is. Ceiling overrides are bounded
 * by their own `upToKb` and are not spent.
 */
export function spend(overrides, today = new Date().toISOString().slice(0, 10)) {
  return overrides.map((override) =>
    !override.spent && override.kind.startsWith("route:")
      ? { ...override, spent: today }
      : override,
  );
}
