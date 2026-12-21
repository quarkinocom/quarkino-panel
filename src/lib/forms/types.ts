/**
 * The shapes a schema-driven form is built from.
 *
 * Read off Quarkino's five `field-metadata` endpoints rather than invented —
 * with two places where the spec stops short, both marked below. The base
 * fills those in as *its own convention* rather than pretending the server
 * already declares them, because a fork that wires up something the spec never
 * promised should be able to see that it is doing so.
 */

/**
 * The coarse classification, and the only closed enum on this surface.
 *
 * `type` is a plain string in the field-metadata responses — the 21-value enum
 * lives on the *authoring* endpoints (`/admin/content-fields`,
 * `/admin/form-fields`, `/admin/settings`, `/admin/spec-forms`), whose subsets
 * are 16, 11, 9 and 6. So a renderer must cope with a `type` it has never
 * heard of, which is also exactly what lets a fork register one.
 */
export type FieldKind =
  "string" | "number" | "boolean" | "date" | "reference" | "list" | "structured";

export interface FieldCapabilities {
  sortable?: boolean;
  filterable?: boolean;
  searchable?: boolean;
  /** The value differs per locale. The panel has two; a fork may have more. */
  localisable?: boolean;
}

export interface FieldMetadata {
  key: string;
  /** One of the 21, or something a fork registered. Not a closed set here. */
  type: string;
  kind?: FieldKind;
  /** Server text, already localised per request. Never translated by the panel. */
  label: string;
  help?: string | null;
  /** A hint at a specific control where a type has more than one. */
  control?: string | null;
  required: boolean;
  unique?: boolean;
  readOnly?: boolean;
  /**
   * Everything type-specific: options, bounds, upload policy.
   *
   * `additionalProperties: true` in the spec, so nothing in here is declared.
   * The conventions the base reads are in `validate.ts`, and it reads them
   * defensively — a `config` that says something unexpected must not throw a
   * form away.
   */
  config?: Record<string, unknown> | null;
  /** Also open in the spec. Reserved; nothing reads it yet. */
  valueSchema?: Record<string, unknown> | null;
  capabilities?: FieldCapabilities;
  /**
   * Half the form's width, beside the next field that also asks for half. They
   * stack where the form has no room for two. The base's convention: how wide a
   * field is drawn is the screen's business and never the server's.
   */
  width?: "half";
  /**
   * Children of a `GROUP`. **This is the base's convention, not the spec's.**
   *
   * The field-metadata response is flat — there is no nested `fields` anywhere
   * in it, and none on `/admin/content-fields` either. `GROUP` is in the type
   * enum with nowhere declared to put what it groups. So the renderer recurses
   * over this, an adapter fills it in from wherever a backend actually puts it,
   * and when Quarkino declares a shape one function changes rather than the
   * renderer.
   */
  fields?: FieldMetadata[];
  /** A `GROUP` that repeats. Also the base's convention. */
  repeatable?: boolean;
}

/** What a form holds. Keys are field keys; a GROUP nests an object or an array. */
export type FormValues = Record<string, unknown>;

/**
 * A validation failure, as a **translation key and its parameters**.
 *
 * Never a message. `schema-forms` calls for Zod, whose messages are English
 * strings — and non-negotiable #2 says every word a person reads comes from
 * `messages/*.json`. A rule that returns text cannot be translated, so rules
 * return this and the renderer resolves it against the catalogue.
 */
export interface FieldIssue {
  key: string;
  values?: Record<string, string | number>;
}

/**
 * Issues by **dotted path** — `address.city`, `items.0.sku`.
 *
 * The same shape and the same paths as `AppError.fields`, which the adapter
 * already flattens this way, so a server-side failure lands on the same input
 * as a client-side one without a second mapping.
 */
export type FormIssues = Record<string, FieldIssue>;

/**
 * What a rule can see beyond its own value: the other values at its
 * level, and the metadata that names them. A group's fields are siblings of
 * each other and of nothing outside the group, which is the scope a *confirm*
 * field means.
 */
export interface RuleContext {
  siblings: FormValues;
  fields: readonly FieldMetadata[];
}
