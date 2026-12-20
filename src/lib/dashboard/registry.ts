/**
 * Widget kind → the component that draws it.
 *
 * The same shape as the field registry, for the same reason: `kind` is a plain
 * string in the response and `data` is an open object *"whose shape follows
 * `kind`"*, so the set is open by design. A fork adds a kind by registering
 * one, and the grid never learns its name.
 *
 * A module-level map rather than context, again for the same reason: an entry
 * is a declaration, not state, and a context would make every registration a
 * provider somebody can forget to nest inside.
 *
 * ## Why this is a map and not a closed `switch`
 *
 * The handbook this design was audited against argues the opposite, in as many
 * words: a closed enum, a `switch` ending in `const unhandled: never`, and
 * *"do not use a lookup object — an object literal happily has a missing key"*.
 * It is right about its own situation and wrong about this one, and the
 * difference is the only thing worth remembering.
 *
 * That handbook describes **one application against one contract**. There a new
 * `kind` is always a change the application must make, so turning it into a
 * compile error is pure profit. This is a **forkable base**: a closed union
 * here would say Quarkino may only ever have the kinds this
 * repository imagined. Dashboards are driven from a widget
 * endpoint whose contents differ per operator and per capability — so the set is open in fact, not only in
 * principle. It is the same argument that made `SchemaForm` a registry.
 *
 * ## What was proposed to soften that, and why it could not be built
 *
 * The obvious middle — keep the map, and fail `npm run lint` when the specs
 * declare a kind nothing has registered — was measured before it was written,
 * and there is nothing to read. In `quarkino.openapi.json` the field is:
 *
 *     "kind": { "type": "string" }
 *     "data": { "type": ["null", "object"], "additionalProperties": true,
 *               "description": "…whose shape follows `kind` (stat/list/timeseries/…)." }
 *
 * No enum, on any of the four dashboard operations. The only place a kind is
 * ever named is a prose description ending in an ellipsis. A gate whose source of truth is a sentence
 * with a "…" in it is a gate that reports whatever the sentence's author last
 * felt like listing.
 *
 * ## So the protection is in two other places, both of which exist
 *
 * **At runtime, visibly.** An unregistered kind renders a tile that *names the
 * kind* — `dashboard.grid.unknown-kind`, in both locales — rather than a blank
 * card or a crash. That is where a fork's new kind actually arrives: from its
 * server, at runtime, not at build time. `tests/dashboard/dashboard.test.ts`
 * holds it: "a kind nothing registered renders rather than hides".
 *
 * **In a fork, closed.** `registeredWidgetKinds()` is exported so a fork — which
 * *does* know its own contract — can write the exhaustiveness test this base
 * cannot. Closed where the contract is known; the contract is known in the fork.
 *
 * And in this repository, `tests/dashboard/kind-parity.test.tsx` holds the one
 * thing that can go quiet here: a fixture whose kind nobody registered still
 * renders, so the catalogue cell would demonstrate the fallback text instead of
 * a widget and every gate would pass a page showing no widget at all.
 */
import type { ComponentType } from "react";

import type { DashboardWidget } from "./types.ts";

export interface WidgetProps {
  widget: DashboardWidget;
}

export interface WidgetKindEntry {
  render: ComponentType<WidgetProps>;
  /**
   * Whether this widget's payload counts as **no records at all**.
   *
   * Per kind, because the answer differs and getting it wrong is the mistake
   * `ux` names: a `stat` of `0` is a measurement and a `list` of `[]` is an
   * absence, and a single falsy check calls both empty. Defaults to *never
   * empty*, so a kind that does not say is rendered rather than hidden.
   */
  isEmpty?: (widget: DashboardWidget) => boolean;
  /**
   * Refuse a payload this kind cannot draw. Return a reason, or `null` when the
   * payload is fine.
   *
   * On the entry rather than in one central validator, for the same reason the
   * whole registry is a map: `data` is *"an open object whose shape follows
   * `kind`"*, and the only code that knows what a kind's shape is, is the code
   * that draws it. A fork's kind brings its own check with its own renderer or
   * it brings none, and bringing none is a decision the fork makes rather than
   * one this base makes for it.
   *
   * The reason is **developer-facing** and never reaches a person: it goes to
   * the console in development, and the tile says the translated
   * `dashboard.grid.unreadable` instead. A server's description of what is
   * wrong with its own payload is not a sentence an operator can act on, and it
   * is not translated.
   */
  check?: (data: Record<string, unknown> | null | undefined) => string | null;
}

const registry = new Map<string, WidgetKindEntry>();

export function registerWidgetKind(
  kind: string,
  entry: WidgetKindEntry,
  options: { replace?: boolean } = {},
): void {
  if (!options.replace && registry.has(kind)) {
    throw new Error(
      `Widget kind "${kind}" is already registered. Pass { replace: true } to override it deliberately.`,
    );
  }
  registry.set(kind, entry);
}

export function getWidgetKind(kind: string): WidgetKindEntry | undefined {
  return registry.get(kind);
}

export function registeredWidgetKinds(): string[] {
  return [...registry.keys()].sort();
}

/** Test seam. Nothing in the app calls this. */
export function clearWidgetKinds(): void {
  registry.clear();
}

/**
 * Which of the five states a tile is in.
 *
 * One function so every widget answers it the same way, and so the
 * empty-versus-zero distinction is made **once** rather than per kind. `error`
 * wins over everything: a tile whose resolver failed has no data to be empty.
 */
export type WidgetState = "loading" | "error" | "invalid" | "empty" | "ready";

export function widgetState(widget: DashboardWidget): WidgetState {
  if (widget.error) return "error";
  // `null` data with no error is a widget that has not resolved yet — a tile
  // just added, or a first paint. Not the same as one that resolved to nothing.
  if (widget.data === null || widget.data === undefined) return "loading";
  const entry = getWidgetKind(widget.kind);
  // Before `isEmpty`, deliberately: `isEmpty` reads the payload's own fields,
  // so a payload it cannot read gets reported as *empty* — a tile calmly saying
  // "nothing to report" about data that arrived and was wrong. Emptiness is a
  // claim about a working resolution.
  if (entry?.check?.(widget.data)) return "invalid";
  return entry?.isEmpty?.(widget) ? "empty" : "ready";
}

/**
 * Why a payload was refused, for a developer. Empty when it was not.
 *
 * Separate from `widgetState` because the state is what the tile renders and
 * this is what the console gets: one is a person's business and the other is
 * not, and returning them together is how a reason ends up on a screen.
 */
export function widgetPayloadProblem(widget: DashboardWidget): string | null {
  if (widget.error || widget.data === null || widget.data === undefined) return null;
  return getWidgetKind(widget.kind)?.check?.(widget.data) ?? null;
}
