import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import { isRecord, type AppError } from "@/lib/api/app-error";
import type { Reading } from "@/lib/pages/binding";
import { FIELD_TYPES } from "@/lib/pages/field-types";

import {
  fieldLabel,
  holdsSecret,
  ownFields,
  type Channel,
  type ConfigField,
} from "./notifications";

export const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** The name, which every channel has whoever carries its messages. */
export const nameField = ({ words }: Reading): FieldMetadata => ({
  key: "name",
  type: FIELD_TYPES.text,
  label: words("name"),
  required: true,
  config: { maxLength: 120 },
});

/** Where its messages may go, and whether they go through it. */
export const routingFields = ({ words }: Reading): FieldMetadata[] => [
  {
    key: "destinationMatch",
    type: FIELD_TYPES.tags,
    label: words("dest"),
    help: words("dest-help"),
    required: false,
    config: { max: 50 },
  },
  {
    key: "isActive",
    type: FIELD_TYPES.toggle,
    label: words("active"),
    help: words("active-help"),
    required: false,
  },
  { key: "isDefault", type: FIELD_TYPES.toggle, label: words("default"), required: false },
];

export const routingOf = (values: FormValues) => ({
  destinationMatch: (Array.isArray(values.destinationMatch) ? values.destinationMatch : []).map(
    String,
  ),
  isActive: values.isActive === true,
  isDefault: values.isDefault === true,
});

/**
 * The provider's own fields, as one group under `config`: that is where the
 * request has them, so a refusal of one lands on it. `stored` is the channel
 * they are changed on. What it holds of a secret is only that there is one.
 */
export function connectionFields(
  declared: readonly ConfigField[] | undefined,
  reading: Reading,
  stored?: Channel,
): FieldMetadata[] {
  const { words } = reading;
  const fields = ownFields(declared).map(({ name, type, secret, required }): FieldMetadata => {
    const kept = secret === true && stored !== undefined && holdsSecret(stored.config, name);
    const label = fieldLabel(name, reading);
    if (secret) {
      return {
        key: name,
        type: FIELD_TYPES.password,
        label,
        help: words("secret-help"),
        required: required === true && !kept,
        config: {
          autocomplete: "new-password",
          placeholder: kept ? words("keep-secret") : undefined,
        },
      };
    }
    if (type === "boolean") return { key: name, type: FIELD_TYPES.toggle, label, required: false };
    return {
      key: name,
      type: type === "number" ? FIELD_TYPES.number : "PAGE_LATIN",
      label,
      required: required === true,
    };
  });
  return fields.length === 0
    ? []
    : [{ key: "config", type: "GROUP", label: words("connection"), required: false, fields }];
}

/** What the form opens on. A secret is never among it. */
export const connectionOf = ({ configFields, config }: Channel): FormValues =>
  Object.fromEntries(
    ownFields(configFields).flatMap(({ name, secret }) =>
      secret || config[name] === undefined || config[name] === null ? [] : [[name, config[name]]],
    ),
  );

/**
 * The values as the request has them. An empty secret is left out, which keeps
 * the one there is. Another field emptied on a stored channel is sent empty.
 */
export function configFrom(
  declared: readonly ConfigField[] | undefined,
  values: unknown,
  stored?: Channel,
): Record<string, unknown> {
  const typed = isRecord(values) ? values : {};
  return Object.fromEntries(
    ownFields(declared).flatMap(({ name, type, secret }): [string, unknown][] => {
      const value = typed[name];
      // A key may begin or end with a space, so a secret is sent as it was typed.
      if (secret) return typeof value === "string" && value !== "" ? [[name, value]] : [];
      if (type === "boolean") return [[name, value === true]];
      const own = type === "number" ? value : text(value);
      if (own !== "" && own !== null && own !== undefined) return [[name, own]];
      const had = stored?.config[name];
      return had === undefined || had === null || had === ""
        ? []
        : [[name, type === "number" ? null : ""]];
    }),
  );
}

/**
 * Of those, what is not as the channel has it. The server lays them over what it
 * holds, so what is left out stays, and a host that did not change does not ask
 * for its password again.
 */
export const changedConfig = (channel: Channel, values: unknown) =>
  Object.fromEntries(
    Object.entries(configFrom(channel.configFields, values, channel)).filter(
      ([name, value]) => value !== (channel.config[name] ?? (value === false ? false : undefined)),
    ),
  );

/** A refusal names the provider's fields bare, and here they stand under `config`. */
export const refusedConfig = (
  error: AppError,
  declared: readonly ConfigField[] | undefined,
): AppError => ({
  ...error,
  fields:
    error.fields &&
    Object.fromEntries(
      Object.entries(error.fields).map(([path, message]) => [
        ownFields(declared).some(({ name }) => name === path) ? `config.${path}` : path,
        message,
      ]),
    ),
});

/** A configuration written by hand, or nothing where it is no object. */
export function parsedConfig(source: unknown): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text(source) || "{}");
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

/** The providers a channel here already has, each with the fields it declares. */
export function providersOf(channels: readonly Channel[]) {
  const known = new Map<string, readonly ConfigField[]>();
  for (const { type, configFields } of channels)
    if (configFields && configFields.length > 0 && !known.has(type)) known.set(type, configFields);
  return known;
}

/** Any provider that has no channel here: nothing says what it asks for. */
export const otherProvider = ({ words }: Reading): FieldMetadata[] => [
  {
    key: "type",
    type: "PAGE_LATIN",
    label: words("provider-code"),
    help: words("provider-code-help"),
    required: true,
    config: { maxLength: 40, pattern: "^[A-Z][A-Z0-9_]{1,39}$" },
  },
  {
    key: "config",
    type: FIELD_TYPES.code,
    label: words("config"),
    help: words("config-help"),
    required: true,
    config: { language: "json" },
  },
];
