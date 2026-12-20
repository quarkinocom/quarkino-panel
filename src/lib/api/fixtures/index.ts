/**
 * Choosing between fixtures and a real backend.
 *
 * One environment variable, because AC 6 asks for a single documented change
 * and because a switch with two halves is a switch that ends up half-thrown.
 *
 *     API_FIXTURES=1        serve from fixtures
 *     (unset)               talk to API_BASE_URL
 *
 * Unset is the real backend, not the other way round: a panel that silently
 * serves fixtures because a variable was missing is a panel that demos
 * perfectly and ships broken.
 */
import { fetchTransport, type Transport } from "../transport.ts";
import type { ListAdapter } from "../adapter.ts";
import { fixtureTransport } from "./transport.ts";
import type { LatencyProfile, ScenarioName } from "./scenarios.ts";

export * from "./scenarios.ts";
export * from "./records.ts";
export * from "./transport.ts";

export function usingFixtures(): boolean {
  return process.env.API_FIXTURES === "1" || process.env.NEXT_PUBLIC_API_FIXTURES === "1";
}

/**
 * The transport this panel should use.
 *
 * The scenario and latency are readable from the environment too, so a
 * developer can look at an empty state or a 422 without editing code — which
 * is the difference between a state that gets checked and one that does not.
 */
export function transportFor(adapter: ListAdapter): Transport {
  if (!usingFixtures()) return fetchTransport;

  return fixtureTransport({
    adapter,
    scenario: (process.env.NEXT_PUBLIC_API_SCENARIO as ScenarioName) || "populated",
    latency: (process.env.NEXT_PUBLIC_API_LATENCY as LatencyProfile) || undefined,
  });
}
