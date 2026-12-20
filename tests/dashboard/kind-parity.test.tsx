/**
 * Every kind the base's own fixtures use is a kind the base registers.
 *
 * An earlier issue settled that the widget registry stays open — a fork adds a kind the
 * base cannot know about, and a closed union here would decide every fork's
 * dashboards for it. The cost of that decision is stated on `registry.ts`:
 * nothing can tell this repository, at build time, that a kind is missing.
 *
 * One place it can, and this is it. `sampleWidgets` drives the catalogue cell,
 * and an unregistered kind renders the *fallback* — "No renderer registered for
 * X" — which is correct behaviour and therefore invisible to every gate: the
 * cell paints, the states differ, axe is happy, and the screenshot is stable.
 * The dashboard entry would be demonstrating its own error message instead of a
 * widget, and nothing would say so. That is the earlier family exactly: a cell that
 * looks fine and shows nothing.
 *
 * A test rather than a scanner, on the earlier grounds — a test is the thing here
 * that can read both sides. The scanner would have to decide which `kind:` keys
 * in a 700-line fixture file are widgets, and `kind` is also a field type, a
 * notification type and a media type in that same file.
 *
 * `.test.tsx` and not `.test.ts`: `registerBaseWidgetKinds` lives beside the
 * components it registers, so importing it imports React.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { sampleWidgets } from "@/catalog/fixtures";
import { registerBaseWidgetKinds } from "@/components/ui/dashboard-grid";
import { getWidgetKind, registeredWidgetKinds } from "@/lib/dashboard/registry";

test("every kind the catalogue's fixtures use has a renderer registered", () => {
  registerBaseWidgetKinds();

  const used = [...new Set(sampleWidgets.map((widget) => widget.kind))].sort();
  // Guards the guard: a fixture set that stopped carrying widgets would make
  // the assertion below vacuously true, which is how an empty expectation
  // matched an empty result for twenty-one entries in an earlier issue.
  assert.ok(used.length > 0, "the fixtures declare no widget kinds at all");

  const unregistered = used.filter((kind) => !getWidgetKind(kind));
  assert.deepEqual(
    unregistered,
    [],
    `these fixture kinds would render the "no renderer" tile in the catalogue: ${unregistered.join(", ")}. ` +
      `Registered: ${registeredWidgetKinds().join(", ")}.`,
  );
});
