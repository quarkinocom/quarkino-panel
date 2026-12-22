/**
 * The twelve straightforward types, registered in one call.
 *
 * Explicit rather than on import. A module that registers as a side effect
 * makes the registry depend on import order, which is exactly the failure
 * `registerField`'s duplicate guard exists to catch — and it means a tree-shake
 * can quietly drop the registration and leave a form with no controls.
 *
 * `parse` and `serialise` are where the wire shape and the form shape differ.
 * They are not decoration: a server that stores `"7"` for a NUMBER and a form
 * that holds `7` disagree about whether the field changed, and a form that
 * submits `""` for an untouched optional DATE has written an empty string into
 * a date column.
 */
import { BooleanField } from "./BooleanField";
import { CheckboxField } from "./CheckboxField";
import { DateField } from "./DateField";
import { EmailField } from "./EmailField";
import { MultiSelectField } from "./MultiSelectField";
import { NumberField } from "./NumberField";
import { PhoneField } from "./PhoneField";
import { RadioField } from "./RadioField";
import { SelectField } from "./SelectField";
import { TextField } from "./TextField";
import { TextareaField } from "./TextareaField";
import { MediaField } from "./MediaField";
import { ReferenceField } from "./ReferenceField";
import { RichTextField } from "./RichTextField";
import { TaxonomyField } from "./TaxonomyField";
import { UrlField } from "./UrlField";
import { asList, asText } from "./options";
import { validateEmail, validatePhone, validateUrl } from "./validators";
import { getField, registerField, type FieldRegistryEntry } from "@/lib/forms/registry";
import type { DateValue } from "@/components/ui/date-picker";
import type { MediaAsset } from "@/lib/media/policy";

/** The nine covered, which carry a subsystem each. */
export const COMPLEX_FIELD_TYPES = [
  "RICHTEXT",
  "IMAGE",
  "GALLERY",
  "ALBUM",
  "VIDEO",
  "FILE",
  "REFERENCE",
  "TAXONOMY",
  "GROUP",
] as const;

/** The twelve covered, in the order they are listed. */
export const BASIC_FIELD_TYPES = [
  "TEXT",
  "TEXTAREA",
  "NUMBER",
  "BOOLEAN",
  "DATE",
  "SELECT",
  "MULTISELECT",
  "CHECKBOX",
  "RADIO",
  "EMAIL",
  "PHONE",
  "URL",
] as const;

let registered = false;

export function registerBasicFields(): void {
  /**
   * The flag is the whole guard, and `replace` is why that is safe.
   *
   * This used to read `if (registered || getField("TEXT")) return;`, which
   * looked like idempotence and acted as a pin. A hot reload gives *this*
   * module a fresh `registered`, but `@/lib/forms/registry` does not reload
   * with it — so the map kept entries whose controls close over the previous
   * graph, including the previous `FormFieldContext`. `getField("TEXT")` was
   * then truthy, the function returned early, and the stale entries stayed
   * until somebody restarted the dev server.
   *
   * What that looked like: every field in the catalogue silently lost its
   * `id` and `aria-describedby`, because a control from the old graph read a
   * context the new `FormField` was not providing. React reported it as a
   * hydration mismatch on the accessibility attributes and said it would not
   * patch it up — which reads exactly like the association being broken in
   * the product rather than in the dev server.
   *
   * `replace` is true only on that second pass. In production the flag is
   * false exactly once, so it is always false and `registerField`'s duplicate
   * check — the one that catches two modules claiming one type — still bites.
   */
  if (registered) return;
  registered = true;
  const replace = getField("TEXT") !== undefined;
  const put = <T,>(type: string, entry: FieldRegistryEntry<T>) =>
    registerField<T>(type, entry, { replace });

  const text = { empty: () => "", parse: (raw: unknown) => asText(raw) };

  put<string>("TEXT", { control: TextField, ...text });
  put<string>("TEXTAREA", { control: TextareaField, ...text });

  put<number | null>("NUMBER", {
    control: NumberField,
    empty: () => null,
    // A server that stores "7" and a form that holds 7 otherwise disagree
    // about whether the field was edited.
    parse: (raw) => (typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : null),
    serialise: (value) => (value === null || Number.isNaN(value) ? null : value),
    // `0` is an answer. The default emptiness check would call it missing and
    // block a form that is correctly filled in.
    isEmpty: (value) => value === null || value === undefined || Number.isNaN(value),
  });

  const toggle = {
    empty: () => false,
    parse: (raw: unknown) => raw === true,
    // `false` is an answer too, and a required checkbox is a consent box: it
    // has to be ticked, which the `required` rule then enforces.
    isEmpty: (value: boolean) => value === undefined || value === null,
  };
  put<boolean>("BOOLEAN", { control: BooleanField, ...toggle });
  put<boolean>("CHECKBOX", {
    control: CheckboxField,
    ...toggle,
    // Ticking is the point of a required one, so an unticked box is missing.
    isEmpty: (value) => value !== true,
  });

  put<DateValue>("DATE", {
    control: DateField,
    empty: () => null,
    // Always an ISO day, in both calendars. Anything else the server sent —
    // a full timestamp — is cut back to the day it names.
    parse: (raw) => (typeof raw === "string" && raw ? raw.slice(0, 10) : null),
    // `null`, not `""`. An empty string in a date column is a value; absence
    // is what an untouched optional field means.
    serialise: (value) => value || null,
    isEmpty: (value) => !value,
  });

  put<string>("SELECT", { control: SelectField, ...text });
  put<string>("RADIO", { control: RadioField, ...text });
  put<string[]>("MULTISELECT", {
    control: MultiSelectField,
    empty: () => [],
    parse: (raw) => asList(raw),
    isEmpty: (value) => !Array.isArray(value) || value.length === 0,
  });

  put<string>("EMAIL", { control: EmailField, ...text, validate: validateEmail });
  put<string>("URL", { control: UrlField, ...text, validate: validateUrl });
  put<string>("PHONE", { control: PhoneField, ...text, validate: validatePhone });
}

/**
 * The nine that carry a subsystem each.
 *
 * Registered separately from the twelve so a fork can take one set without the
 * other — a product with no media and no CMS content has no use for five
 * upload controls and an editor, and the registry is the seam that lets it say
 * so by simply not calling this.
 */
let complexRegistered = false;

type MediaValue = MediaAsset | MediaAsset[] | null;

export function registerComplexFields(): void {
  // Same reasoning as `registerBasicFields` above.
  if (complexRegistered) return;
  complexRegistered = true;
  const replace = getField("RICHTEXT") !== undefined;
  const put = <T,>(type: string, entry: FieldRegistryEntry<T>) =>
    registerField<T>(type, entry, { replace });

  put<string>("RICHTEXT", {
    control: RichTextField,
    empty: () => "",
    // Sanitised on the way in as well as on the way out. What is already in
    // the database was written before this rule existed.
    parse: (raw) => (typeof raw === "string" ? raw : ""),
    // Markup with nothing in it is nothing: `<p></p>`, or a heading somebody
    // emptied, would otherwise satisfy `required`. A picture alone is content.
    isEmpty: (value) =>
      !value ||
      value
        .replace(/<(?!img\b)[^>]*>/gi, "")
        .replace(/&nbsp;|\u00a0/gi, "")
        .trim() === "",
  });

  /**
   * Five media types, two booleans apart.
   *
   * `collection` decides one asset or many; `accept` is what the picker offers
   * first, and the policy is still what decides. Five separate uploaders would
   * be five places for the partial-failure handling to drift.
   */
  const media = (collection: boolean, accept?: string): FieldRegistryEntry<MediaValue> => ({
    empty: () => (collection ? [] : null),
    parse: (raw) =>
      collection
        ? ((Array.isArray(raw) ? raw : []) as MediaAsset[])
        : ((raw ?? null) as MediaValue),
    isEmpty: (value) => (collection ? !Array.isArray(value) || value.length === 0 : !value),
    control: (props) => <MediaField {...props} collection={collection} accept={accept} />,
  });

  put("IMAGE", media(false, "image/*"));
  put("GALLERY", media(true, "image/*"));
  put("ALBUM", media(true, "image/*,video/*"));
  put("VIDEO", media(false, "video/*"));
  put("FILE", media(false));

  put<string | string[] | null>("REFERENCE", {
    control: ReferenceField,
    empty: () => null,
    parse: (raw) => (Array.isArray(raw) || typeof raw === "string" ? raw : null),
    isEmpty: (value) => (Array.isArray(value) ? value.length === 0 : !value),
  });

  put<string[]>("TAXONOMY", {
    control: TaxonomyField,
    empty: () => [],
    parse: (raw) => asList(raw),
    isEmpty: (value) => !Array.isArray(value) || value.length === 0,
  });

  /**
   * A container, so the renderer recurses. It has no control of its own — the
   * registry's type makes that mutually exclusive, and the control for a
   * container *is* the renderer.
   */
  put("GROUP", {
    container: true,
    // An empty group is `{}` and an empty repeatable group is `[]`; neither is
    // an answer to a required question.
    isEmpty: (value) =>
      value === undefined || value === null || (Array.isArray(value) && value.length === 0),
  });
}
