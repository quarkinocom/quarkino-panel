/**
 * The six types the design asks for that the twelve and the nine did not cover,
 * registered in one call.
 *
 * Separate from `registerBasicFields` and `registerComplexFields` for the
 * reason those two are separate from each other: a fork takes the set it needs
 * by calling it or not. It follows their idempotence rule, flag and `replace`.
 * The type names are the design's own, upper-cased as the others are, and none
 * of them is in the Quarkino field-metadata enum: they are the base's, and an
 * adapter maps whatever a backend calls them.
 *
 * A repeating row table is not here. A repeatable `GROUP` renders through
 * `SchemaForm`, and `RepeaterInput` is its table presentation for hand-built
 * forms until that renderer takes it.
 */
import { getField, registerField, type FieldRegistryEntry } from "@/lib/forms/registry";
import { normaliseColor } from "@/lib/forms/color";
import { toPairs, type KeyValuePair } from "@/lib/forms/key-value";
import { toRange, type NumberRange } from "@/lib/forms/range";
import { toTranslations, type TranslationValues } from "@/lib/forms/translations";
import { toInstant, toWallClock } from "@/lib/forms/wall-clock";

import { ColorField } from "./ColorField";
import { DateTimeField } from "./DateTimeField";
import { KeyValueField } from "./KeyValueField";
import { RangeField } from "./RangeField";
import { SlugField } from "./SlugField";
import { TranslationsField } from "./TranslationsField";
import { asText } from "./options";
import { validateColor, validateKeyValue, validateRange, validateSlug } from "./validators";

export const EXTENDED_FIELD_TYPES = [
  "COLOR",
  "SLUG",
  "KEYVALUE",
  "TRANSLATIONS",
  "RANGE",
  "DATETIME",
] as const;

let registered = false;

export function registerExtendedFields(): void {
  // The same guard as `registerBasicFields`, for the same hot-reload reason.
  if (registered) return;
  registered = true;
  const replace = getField("COLOR") !== undefined;
  const put = <T,>(type: string, entry: FieldRegistryEntry<T>) =>
    registerField<T>(type, entry, { replace });

  put<string>("COLOR", {
    control: ColorField,
    empty: () => "",
    parse: (raw) => asText(raw),
    // The control writes one spelling; the server's three-digit form is read
    // as the same colour rather than reported as a change.
    serialise: (value) => normaliseColor(value) ?? value,
    validate: validateColor,
  });

  put<string>("SLUG", {
    control: SlugField,
    empty: () => "",
    parse: (raw) => asText(raw),
    validate: validateSlug,
  });

  put<KeyValuePair[]>("KEYVALUE", {
    control: KeyValueField,
    empty: () => [],
    parse: (raw) => toPairs(raw),
    // A row with no key is a row nobody filled in.
    isEmpty: (value) =>
      !Array.isArray(value) || value.every((pair) => pair.key.trim() === "" && pair.value === ""),
    validate: validateKeyValue,
  });

  put<TranslationValues>("TRANSLATIONS", {
    control: TranslationsField,
    empty: () => ({}),
    parse: (raw) => toTranslations(raw),
    // Required means one language has something in it. Which languages must
    // all be filled is a rule the server owns.
    isEmpty: (value) => Object.values(value ?? {}).every((text) => text.trim() === ""),
  });

  put<NumberRange>("RANGE", {
    control: RangeField,
    empty: () => ({ from: null, to: null }),
    parse: (raw) => toRange(raw),
    isEmpty: (value) => !value || (value.from === null && value.to === null),
    validate: validateRange,
  });

  put<string | null>("DATETIME", {
    control: DateTimeField,
    empty: () => null,
    parse: (raw) => toWallClock(raw),
    // The contract's date-times are instants, so what is sent carries its zone.
    serialise: (value) => toInstant(value),
    isEmpty: (value) => !value,
  });
}
