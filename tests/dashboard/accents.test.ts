import assert from "node:assert/strict";
import test from "node:test";

/**
 * Two origins for one field, and the resolver that keeps them apart.
 *
 * `color` on the layout body is `["string", "null"]` with no `format` and no
 * `pattern`, so whatever a backend stores has to be drawable — and what an
 * operator picks inside this panel is subject to this repo's rules instead.
 */
import {
  WIDGET_ACCENTS,
  isWidgetAccent,
  widgetAccentValue,
} from "../../src/lib/dashboard/accents.ts";

test("an operator's accent resolves to a token, so it still follows the theme", () => {
  for (const accent of WIDGET_ACCENTS) {
    const value = widgetAccentValue(accent);
    assert.match(
      value ?? "",
      /^var\(--color-[a-z-]+\)$/,
      `${accent} has to resolve through a custom property, or it freezes at the theme it was picked in`,
    );
  }
});

test("every accent is a different colour, which is the one thing a swatch row owes", () => {
  const values = WIDGET_ACCENTS.map((accent) => widgetAccentValue(accent));
  assert.equal(new Set(values).size, WIDGET_ACCENTS.length);
});

test("a server's hex is still drawn, through the same allowlist branding uses", () => {
  assert.equal(widgetAccentValue("#3366ff"), "#3366ff");
  assert.equal(widgetAccentValue("#3366FF"), "#3366ff");
  assert.equal(widgetAccentValue("#36f"), "#36f");
});

test("anything else is no accent, which is a working tile", () => {
  // The value reaches a style attribute, so the refusals matter more than the
  // acceptances. `red` is a legal CSS colour and is still refused: the parser is
  // an allowlist rather than an escaper, which is the whole reason branding
  // shares it.
  for (const refused of [
    "red",
    "accent-7",
    "accent-0",
    "var(--color-danger)",
    "#3366ff; background: url(x)",
    "javascript:alert(1)",
    "",
    null,
    undefined,
  ]) {
    assert.equal(widgetAccentValue(refused as string | null | undefined), null, String(refused));
  }
});

test("isWidgetAccent does not answer for a property it inherited", () => {
  // `value in record` is true for `toString`, and the record is what decides
  // whether a stored value is an operator's choice or a server's string.
  assert.equal(isWidgetAccent("toString"), false);
  assert.equal(isWidgetAccent("constructor"), false);
  assert.equal(isWidgetAccent("accent-1"), true);
});
