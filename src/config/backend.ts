/**
 * Which backend this panel talks to. **The fork's choice, in the fork's own
 * directory.**
 *
 * This file exists because each spike had to work out for itself that
 * the base ships `QueryProvider` and no `ApiProvider`, that `useApi()`
 * throws a deliberately good error saying "a fork chooses one", and that
 * nothing anywhere says *where* the choosing goes. Then each of them put it in
 * `src/lib/` and were failed by `scripts/check-api-boundary.mjs`, which
 * forbids naming an adapter outside `src/lib/api/` — so the base's own gate
 * refused a fork's required first step.
 *
 * The gate was right and the missing piece was this: one declared place, in
 * `src/config/` where a fork already knows to look, which the gate allows by
 * name. Everything above it still speaks `ListQuery` and `AppError` and still
 * cannot tell which backend answered.
 *
 * A fork edits three things here and nothing else:
 *
 *   1. `adapter` — `quarkinoAdapter`, or a fork's own.
 *   2. `fixtures` — its own paths, wrapped around the base's. Optional; the
 *      base's generic records answer everything until a fork has real screens.
 *   3. Nothing else. The base wires the rest.
 */
import { quarkinoAdapter } from "@/lib/api/adapters/quarkino";
import type { ListAdapter } from "@/lib/api/adapter";
import type { StepUpAdapter } from "@/lib/api/react/step-up";
import type { Transport } from "@/lib/api/transport";

/**
 * The base ships Quarkino's because a panel with no adapter does not start.
 * A fork on another backend replaces it here, the same way it replaces
 * `src/config/brand.ts`.
 */
export const adapter: ListAdapter = quarkinoAdapter;

/**
 * A fork's own fixture paths, wrapped around the base's.
 *
 * Each spike wrote the same twenty lines — intercept what this product knows,
 * delegate the rest — which is the definition of something that belongs in the
 * base. The base now composes it; a fork only supplies the wrapper.
 *
 * ```ts
 * export const extendFixtures: FixtureExtension = (base) => (spec, baseUrl) => {
 *   if (spec.path === "/admin/things" && spec.method === "GET") {
 *     return Promise.resolve({ ok: true, status: 200, body: { data: things } });
 *   }
 *   return base(spec, baseUrl);
 * };
 * ```
 */
export type FixtureExtension = (base: Transport) => Transport;

/** Unset in the base: the generic records are enough until a fork has screens. */
export const extendFixtures: FixtureExtension | undefined = undefined;

/**
 * Step-up re-authentication, where this backend has it. **`null` in the
 * base**: then a mutation that declares `stepUp` simply runs, and its refusal is
 * its own error.
 *
 * Quarkino has one. Its `POST /me/security/step-up` takes `{ password }` or
 * `{ code }` and sets a short-lived cookie its write guard honours. The adapter
 * is the factor the operator proves, what the guard's refusal looks like, and
 * the exchange through the panel's own route:
 *
 * ```ts
 * export const stepUp: StepUpAdapter = {
 *   factor: () => (operatorHasTwoFactors() ? "code" : "password"),
 *   required: (error) => isAppError(error) && error.status === 403 && error.code === "STEP_UP_REQUIRED",
 *   exchange: async (proof, signal) => { … POST /me/security/step-up … },
 * };
 * ```
 *
 * The code in `required` is illustrative: the spec declares none, so check
 * what the guard actually sends before relying on it.
 */
export const stepUp: StepUpAdapter | null = null;
