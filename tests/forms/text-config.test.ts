/**
 * What a text-shaped field reads off `config`, and the gap that let three types
 * ignore it.
 *
 * `TextField` read `autocomplete`, `placeholder` and `maxLength`;
 * `EmailField`, `UrlField` and `TextareaField` rendered the same controls and
 * never opened `field.config` at all. The rule engine still applied the bound —
 * every string field gets `too-long` — so this was never a validation hole. What
 * was missing is the *native* cap and the placeholder, and `TextField`'s own
 * comment is the argument: a cap that stops the keystroke is kinder than
 * telling somebody afterwards that they typed too much. That claim is about
 * typing, not about a field's type.
 *
 * A `.ts` test, so it runs without a DOM: `textConfigOf` is a pure function
 * over metadata, which is the half that can be held. It is also the half that
 * was wrong, because nothing had ever asked a non-TEXT field about config.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { textConfigOf } from "../../src/components/fields/options.ts";
import type { FieldMetadata } from "../../src/lib/forms/types.ts";

const field = (config?: Record<string, unknown>): FieldMetadata =>
  ({ key: "f", type: "TEXT", label: "F", config }) as FieldMetadata;

test("a field with no config at all still produces a usable set", () => {
  // The defensive posture an earlier issue took for bounds: a config that says nothing, or
  // something unexpected, must not throw a form away.
  assert.deepEqual(textConfigOf(field(), "off"), {
    autoComplete: "off",
    placeholder: undefined,
    maxLength: undefined,
  });
  assert.deepEqual(textConfigOf(field({ maxLength: "120", placeholder: 7 }), "email"), {
    autoComplete: "email",
    placeholder: undefined,
    maxLength: undefined,
  });
});

test("the server's autocomplete wins over the type's own default", () => {
  // Only the server knows this address is the *billing* one.
  assert.equal(
    textConfigOf(field({ autocomplete: "billing email" }), "email").autoComplete,
    "billing email",
  );
  assert.equal(textConfigOf(field({}), "email").autoComplete, "email");
});

test("the cap and the placeholder come through", () => {
  assert.deepEqual(
    textConfigOf(field({ maxLength: 120, placeholder: "you@example.test" }), "url"),
    {
      autoComplete: "url",
      placeholder: "you@example.test",
      maxLength: 120,
    },
  );
});

/**
 * The part that is really being asserted: every control that renders a text
 * input reads config through the one function.
 *
 * Source text rather than a render, because what is asserted is the call each
 * one makes, not what it draws. The extractor throws rather than finding
 * nothing, on this repo's standing terms.
 */
import { readFileSync } from "node:fs";
import { repoRoot } from "../support/files.ts";

const TEXT_SHAPED = ["TextField", "EmailField", "UrlField", "TextareaField"];

test("every text-shaped field reads config through the one function", () => {
  for (const name of TEXT_SHAPED) {
    const source = readFileSync(`${repoRoot}/src/components/fields/${name}.tsx`, "utf8");
    assert.ok(source.length > 0, `${name}.tsx is empty — this check is reading nothing`);
    assert.match(
      source,
      /\btextConfigOf\b/,
      `${name} renders a text control without reading config through textConfigOf.\n` +
        `Three of these four ignored config entirely before, and nothing said so\n` +
        `because no test had asked a non-TEXT field about it.`,
    );
  }
});
