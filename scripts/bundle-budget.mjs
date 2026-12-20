/**
 * The bundle budget: what `bundle-report.mjs --check` holds a build to.
 *
 * Split from the report because the report needs a build and a server and the
 * judgement needs neither. `tests/gates/bundle-budget.test.ts` holds the rules
 * here against made-up measurements, and `check-counts.mjs` reads the ceilings
 * so `performance-budget` cannot quote different ones.
 *
 * Two kinds of rule, and the second is the newer one:
 *
 * - **Growth**, against the committed baseline — 20 KB for the total and for
 *   each route's First Load JS. A ratchet: it catches a step, and it cannot see
 *   where the steps have led. The panel went 808 KB → 1,226 KB in legal steps,
 *   every run green.
 * - **Ceilings**, absolute, so the steps have somewhere to stop. Set on
 *   2026-09-27 a little over the base as measured — 1,226.0 KB in total and
 *   459.2 KB for its heaviest route, `/catalog` — which leaves about three
 *   growth steps of room: enough that a feature does not trip it, little enough
 *   that the next third of a megabyte is a decision somebody writes down. A
 *   forked build measured the same day at 981.4 KB and 453.2 KB; the ceiling is
 *   the base's, because the base is the larger of the two builds a pipeline
 *   here produces.
 *
 * A ceiling override must say how far it goes (`upToKb`), and a growth
 * override is **spent** by the `bundle:update` that records the growth.
 * Before that, an override named only its kind and excused that kind for ever:
 * one `chunk-ceiling` written for ApexCharts excused every chunk past 100 KB,
 * including a 110 KB Radix chunk in a fork's first load, and the `total-growth`
 * written for the editor had excused all total growth since then.
 */

/** A single chunk past this must be `dynamic()`-imported. */
export const CHUNK_CEILING_KB = 100;
/** Growth past this needs a written reason. */
export const TOTAL_GROWTH_KB = 20;
/**
 * The same ceiling, per route.
 *
 * Added when the route figures became measurable, because the total alone
 * misses the regression that matters most: importing something a *different*
 * route already pulls in moves no new bytes into the build and still adds them
 * to this route's first load. Demonstrated with a vector map — `/blank` gained
 * **69.4 KB** of First Load JS while the total grew by nothing at all.
 */
export const ROUTE_GROWTH_KB = 20;
/** All client JS, gzipped, whatever the steps were. */
export const TOTAL_CEILING_KB = 1300;
/** Any one route's First Load JS, gzipped. */
export const ROUTE_CEILING_KB = 500;
/** Below this, a difference is noise: a hash change, a comment, a reorder. */
export const NOISE_KB = 0.5;

const kb = (bytes) => bytes / 1024;
const fmt = (bytes) => `${kb(bytes).toFixed(1)} KB`;
const sign = (n) => (n > 0 ? `+${n.toFixed(1)}` : n.toFixed(1));

/**
 * Everything the build breaks, as sentences.
 *
 * `now` is a measurement — `{ totalBytes, largest, routes }` — and `before`
 * the committed baseline, or `null` where there is none yet. The ceilings are
 * judged either way: they need nothing to compare against.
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

  if (kb(now.totalBytes) > TOTAL_CEILING_KB && !excusedUpTo("total-ceiling", now.totalBytes)) {
    found.push(
      `Client JS is ${fmt(now.totalBytes)} gzipped, past the ${TOTAL_CEILING_KB} KB ceiling.\n` +
        `      Growth steps are budgeted; where they lead is not, until this. Take something ` +
        `out, or add a "total-ceiling" override with a reason and an "upToKb".`,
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

  const growth = kb(now.totalBytes - before.totalBytes);
  if (growth > TOTAL_GROWTH_KB && !excused("total-growth")) {
    found.push(
      `Client JS grew ${sign(growth)} KB, past the ${TOTAL_GROWTH_KB} KB budget.\n` +
        `      Exceeding a budget is allowed; doing it silently is not. Add an override with a reason.`,
    );
  }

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

  if (Math.abs(growth) > NOISE_KB && growth <= TOTAL_GROWTH_KB) {
    found.push(
      `The baseline is stale: ${fmt(before.totalBytes)} recorded, ${fmt(now.totalBytes)} measured ` +
        `(${sign(growth)} KB).\n` +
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
    !override.spent && (override.kind === "total-growth" || override.kind.startsWith("route:"))
      ? { ...override, spent: today }
      : override,
  );
}
