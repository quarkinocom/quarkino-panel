/**
 * Type → control, and everything else that type needs.
 *
 * `schema-forms` states the rule this file exists to make true: **adding a
 * field type is adding a registry entry, never editing the renderer.** That is
 * not tidiness — it is the difference between a fork adding its own type and a
 * fork patching shared code that the other fork also ships.
 *
 * The registry is a module-level map rather than React context on purpose. An
 * entry is a *declaration*, not state: it does not change between renders, it
 * has to be readable from a validator that never mounts, and a context would
 * make every registration a provider a caller could forget to nest inside.
 */
import type { ComponentType } from "react";

import type { FieldIssue, FieldMetadata, RuleContext } from "./types.ts";

/**
 * What a control receives. It reads its own accessibility association from
 * `useFormField()` rather than being handed one, so a control cannot render
 * without the wiring it never writes.
 */
export interface FieldControlProps<TValue = unknown> {
  field: FieldMetadata;
  value: TValue;
  onChange: (value: TValue) => void;
  /** Marks the field touched, which is when its errors become visible. */
  onBlur: () => void;
  /** The dotted path, for a nested `GROUP`. Controls rarely need it. */
  path: string;
  disabled?: boolean;
}

interface FieldRegistryBase<TValue = unknown> {
  /** A server value into a form value. Identity when omitted. */
  parse?: (raw: unknown, field: FieldMetadata) => TValue;
  /** A form value back out. Identity when omitted. */
  serialise?: (value: TValue, field: FieldMetadata) => unknown;
  /** The value a field starts at with nothing stored. */
  empty?: (field: FieldMetadata) => TValue;
  /**
   * Whether the value counts as absent — which is what `required` tests.
   *
   * Per type, because emptiness is: `false` is a real answer for a BOOLEAN,
   * `0` is a real answer for a NUMBER, and `[]` is not a real answer for a
   * MULTISELECT. A single `!value` check gets all three wrong.
   */
  isEmpty?: (value: TValue, field: FieldMetadata) => boolean;
  /**
   * Rules beyond required, bounds and pattern. Returns a key, never a message.
   * `context` is the field's siblings, for a rule that has to read another
   * field's value.
   */
  validate?: (value: TValue, field: FieldMetadata, context?: RuleContext) => FieldIssue | null;
}

/**
 * A container has no control of its own, and a leaf must have one.
 *
 * Expressed as a union rather than an optional prop so neither mistake is
 * constructible: a `GROUP` cannot be given a control that would never render,
 * and a `TEXT` cannot be registered without one and fail at the first form
 * that uses it.
 */
export type FieldRegistryEntry<TValue = unknown> = FieldRegistryBase<TValue> &
  (
    | {
        /**
         * The renderer recurses into this type's `fields` — `GROUP`, and
         * whatever a fork adds that nests.
         */
        container: true;
        control?: never;
      }
    | { container?: false; control: ComponentType<FieldControlProps<TValue>> }
  );

/**
 * Stored with the value type erased.
 *
 * A registry is heterogeneous by definition — `TEXT` holds strings and
 * `MULTISELECT` holds arrays — so the map cannot be typed in the value. The
 * cast is confined to these two functions; every caller above them keeps its
 * own type through `registerField<TValue>`.
 */
type AnyFieldEntry = FieldRegistryEntry<unknown>;

const registry = new Map<string, AnyFieldEntry>();

/**
 * Registering the same type twice is a mistake by default.
 *
 * Two entries for `TEXT` means whichever module loaded last wins, which is an
 * import-order bug and looks like the control randomly changing. A fork that
 * genuinely means to replace a base type says so, and then it is a decision
 * rather than an accident.
 */
export function registerField<TValue>(
  type: string,
  entry: FieldRegistryEntry<TValue>,
  options: { replace?: boolean } = {},
): void {
  if (!options.replace && registry.has(type)) {
    throw new Error(
      `Field type "${type}" is already registered. Pass { replace: true } to override it deliberately.`,
    );
  }
  registry.set(type, entry as unknown as AnyFieldEntry);
}

export function getField(type: string): AnyFieldEntry | undefined {
  return registry.get(type);
}

/** Every registered type, sorted, for a catalogue page or a fork's own check. */
export function registeredFieldTypes(): string[] {
  return [...registry.keys()].sort();
}

/** Test seam. Nothing in the app calls this. */
export function clearFieldRegistry(): void {
  registry.clear();
}

/**
 * The value a field starts at, honouring the entry's own idea of empty.
 *
 * Falls back to `undefined` rather than `""`: an unregistered type has no
 * business being given a string.
 */
export function emptyValueFor(field: FieldMetadata): unknown {
  const entry = getField(field.type);
  return entry?.empty ? entry.empty(field) : undefined;
}

/**
 * Whether a value counts as absent, with a default that is right for the
 * common cases and overridable for the ones it is not.
 */
export function isFieldEmpty(field: FieldMetadata, value: unknown): boolean {
  const entry = getField(field.type);
  if (entry?.isEmpty) return entry.isEmpty(value, field);
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}
