/**
 * What the panel sends to `PUT /admin/dashboard/layout`, against what the
 * endpoint says it takes — read out of the spec rather than typed here.
 *
 * This exists because the two drifted and nothing noticed. `LayoutEntry` is a
 * hand-written mirror of a generated contract: rule 4 says types are generated
 * and never hand-written, and `check-api-boundary.mjs` forbids a screen from
 * importing a backend's shapes — so the panel-level type beside `DashboardGrid`
 * is a deliberate *copy*, and a copy is a thing that goes stale. It had:
 *
 *   - `key`, where the request body requires **`widgetKey`**;
 *   - no `title` and no `color`, which the body accepts and which are the whole
 *     of an operator renaming or recolouring a tile.
 *
 * The body is `additionalProperties: false` and `widgetKey` is required, so the
 * arrangement this panel produced could not be accepted by the endpoint it was
 * addressed to. Nothing caught it because the base is static: no fork exists yet to make
 * the request, so the only thing that could disagree with the spec was a test,
 * and there was not one.
 *
 * Driven from the spec on `pagination.test.ts`'s grounds — a hand-listed
 * expectation is right on the day it is written and then quietly describes the
 * previous version of a contract while claiming to describe this one.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  LAYOUT_MAX_WIDGETS,
  WIDGET_TITLE_MAX_LENGTH,
  layoutOf,
  overrideWidget,
  type DashboardWidget,
} from "../../src/lib/dashboard/types.ts";
import { loadSpec } from "../support/specs.ts";

interface JsonSchema {
  type?: string | string[];
  required?: string[];
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  additionalProperties?: boolean | JsonSchema;
  maxItems?: number;
  maxLength?: number;
}

function layoutBodySchema(): JsonSchema {
  const spec = loadSpec("quarkino") as unknown as {
    paths: Record<
      string,
      Record<string, { requestBody?: { content: Record<string, { schema: JsonSchema }> } }>
    >;
  };
  const body = spec.paths["/admin/dashboard/layout"]?.put?.requestBody;
  // Throw rather than skip. A parity check that cannot find one side and
  // reports nothing is the same failure wearing a different hat — the earlier rule,
  // and the reason both of its extractors throw too.
  assert.ok(body, "the spec has no request body for PUT /admin/dashboard/layout");
  const schema = body.content["application/json"]?.schema;
  assert.ok(schema, "the layout request body declares no JSON schema");
  const item = schema.properties?.widgets?.items;
  assert.ok(item, "the layout body's `widgets` array declares no item schema");
  return item;
}

const widget = (over: Partial<DashboardWidget> = {}): DashboardWidget => ({
  key: "a",
  title: "Open cases",
  size: "M",
  category: "operations",
  kind: "stat",
  error: false,
  ...over,
});

test("every field the panel sends is a field the endpoint declares", () => {
  const item = layoutBodySchema();
  const allowed = new Set(Object.keys(item.properties ?? {}));
  // The *body* is `additionalProperties: false`; the item is not, so an
  // undeclared field on an entry is permitted by the letter of the schema and
  // ignored by the server. Held to the stricter rule anyway, and deliberately:
  // a field the contract does not name is one the panel believes it is saving
  // and the server is dropping, which is the failure mode an earlier issue already is —
  // silently sending less than the operator did, one direction over.
  assert.ok(allowed.size > 0, "the layout item declares no properties at all");

  const renamed = overrideWidget([widget()], "a", { title: "My cases", color: "#3366ff" });
  const sent = layoutOf(renamed)[0];

  const unknown = Object.keys(sent).filter((field) => !allowed.has(field));
  assert.deepEqual(unknown, [], `sent fields the endpoint does not declare: ${unknown.join(", ")}`);
});

test("every field the endpoint requires is a field the panel sends", () => {
  const item = layoutBodySchema();
  const sent = layoutOf([widget()])[0];
  const missing = (item.required ?? []).filter((field) => !(field in sent));
  assert.deepEqual(
    missing,
    [],
    `the endpoint requires ${missing.join(", ")} and the panel does not send it — ` +
      "the whole arrangement would be refused, not just this field",
  );
});

test("a rename and a recolour survive the trip; an untouched tile sends neither", () => {
  const untouched = layoutOf([widget()])[0];
  assert.ok(
    !("title" in untouched) && !("color" in untouched),
    "an untouched tile must send no override at all: sending the resolved title back " +
      "pins the operator to today's default for ever",
  );

  const [renamed] = layoutOf(overrideWidget([widget()], "a", { title: "My cases" }));
  assert.equal(renamed.title, "My cases");

  const [cleared] = layoutOf(overrideWidget([widget()], "a", { title: null }));
  assert.equal(
    cleared.title,
    null,
    "null is how an override is cleared, and is not the same as absent",
  );

  const [coloured] = layoutOf(overrideWidget([widget()], "a", { color: "#3366ff" }));
  assert.equal(coloured.color, "#3366ff");
});

test("the panel's caps are the contract's caps, read from the spec", () => {
  const item = layoutBodySchema();
  const spec = loadSpec("quarkino") as unknown as {
    paths: Record<
      string,
      Record<string, { requestBody: { content: Record<string, { schema: JsonSchema }> } }>
    >;
  };
  const widgets =
    spec.paths["/admin/dashboard/layout"].put.requestBody.content["application/json"].schema
      .properties?.widgets;

  assert.equal(
    widgets?.maxItems,
    LAYOUT_MAX_WIDGETS,
    "LAYOUT_MAX_WIDGETS has drifted from the spec",
  );
  assert.equal(
    item.properties?.title?.maxLength,
    WIDGET_TITLE_MAX_LENGTH,
    "WIDGET_TITLE_MAX_LENGTH has drifted from the spec",
  );
});
