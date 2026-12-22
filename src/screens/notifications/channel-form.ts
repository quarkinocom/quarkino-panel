import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import { isRecord } from "@/lib/api/app-error";
import type { Reading } from "@/lib/pages/binding";
import { FIELD_TYPES } from "@/lib/pages/field-types";

import {
  fieldLabel,
  holdsSecret,
  ownFields,
  type Channel,
  type ConfigField,
  type Kind,
} from "./notifications";
import { hintOf, PROVIDERS, type FieldHint } from "./providers";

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

/** A currency the instance has, for the price of a message. */
export interface CurrencyChoice {
  code: string;
  name?: string;
}

/** What drawing a provider's fields needs past the fields themselves. */
export interface ConnectionContext {
  /** The provider's code. */
  type: string;
  /** The channel they are changed on. What it holds of a secret is only that there is one. */
  stored?: Channel;
  /** The instance's currencies, where this operator may read them. */
  currencies?: readonly CurrencyChoice[];
  /** The values as typed so far, for what one field says about another. */
  typed?: FormValues;
}

/** The help under a field: what it is, and what changing it costs. */
function helpOf(
  name: string,
  hint: FieldHint,
  reading: Reading,
  secret: boolean,
  editing: boolean,
) {
  const { words } = reading;
  const parts = [
    hint.hint ? words(`hint.${name}`) : undefined,
    secret ? words("secret-help") : undefined,
    hint.scopesSecret && editing ? words("scopes-secret") : undefined,
  ].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(" ") : undefined;
}

/** The currency a price is in: as typed, as stored, or the provider's own. */
function currencyOf({ typed, stored }: ConnectionContext, hint: FieldHint) {
  const config = typed?.config;
  const own = isRecord(config) ? config.currencyCode : undefined;
  const chosen = typeof own === "string" ? own : stored?.config.currencyCode;
  return typeof chosen === "string" && chosen.trim() ? chosen.trim() : hint.currency;
}

/** One of the provider's fields as a control, with what the server holds it to. */
function controlOf(
  { name, type, secret, required }: ConfigField & { name: string },
  context: ConnectionContext,
  reading: Reading,
): FieldMetadata {
  const { words } = reading;
  const { stored } = context;
  const hint = hintOf(context.type, name);
  const label = fieldLabel(name, reading);
  const help = helpOf(name, hint, reading, secret === true, stored !== undefined);
  const placeholder = hint.example ? words(`example.${name}`) : undefined;

  if (secret) {
    const kept = stored !== undefined && holdsSecret(stored.config, name);
    return {
      key: name,
      // A key file's PEM is many lines; it is never filled back in either way.
      type: hint.control === "multiline" ? FIELD_TYPES.code : FIELD_TYPES.password,
      label,
      help,
      required: required === true && !kept,
      config: {
        autocomplete: "new-password",
        placeholder: kept ? words("keep-secret") : undefined,
        rows: 6,
      },
    };
  }
  if (type === "boolean")
    return { key: name, type: FIELD_TYPES.toggle, label, help, required: false };
  const base = { key: name, label, help, required: required === true };
  if (type === "number") {
    if (hint.control === "money") {
      const currency = currencyOf(context, hint);
      return {
        ...base,
        type: FIELD_TYPES.money,
        config: { min: hint.min, unit: currency },
      };
    }
    return { ...base, type: FIELD_TYPES.number, config: { min: hint.min, max: hint.max } };
  }
  if (hint.control === "select") {
    return {
      ...base,
      type: FIELD_TYPES.select,
      config: {
        options: (hint.options ?? []).map((value) => ({
          value,
          label: words(`option.${name}.${value}`),
        })),
      },
    };
  }
  if (hint.control === "currency" && context.currencies && context.currencies.length > 0) {
    const had = stored?.config[name];
    const codes = context.currencies.map(({ code }) => code);
    return {
      ...base,
      type: FIELD_TYPES.select,
      config: {
        options: [
          ...context.currencies.map(({ code, name: called }) => ({
            value: code,
            label: called ? `${called} (${code})` : code,
          })),
          // One no longer offered is still the channel's, and stays choosable.
          ...(typeof had === "string" && had && !codes.includes(had)
            ? [{ value: had, label: had }]
            : []),
        ],
      },
    };
  }
  if (hint.control === "email") {
    return { ...base, type: FIELD_TYPES.email, config: { placeholder } };
  }
  return {
    ...base,
    type: hint.control === "text" ? FIELD_TYPES.text : "PAGE_LATIN",
    config: {
      pattern: hint.pattern,
      placeholder,
      ...(hint.control === "currency" && { maxLength: 3 }),
    },
  };
}

/**
 * The provider's own fields, as one group under `config`: that is where the
 * request has them, so a refusal of one lands on it.
 */
export function connectionFields(
  declared: readonly ConfigField[] | undefined,
  reading: Reading,
  context: ConnectionContext,
): FieldMetadata[] {
  const fields = ownFields(declared).map((field) => controlOf(field, context, reading));
  return fields.length === 0
    ? []
    : [
        {
          key: "config",
          type: "GROUP",
          label: reading.words("connection"),
          required: false,
          fields,
        },
      ];
}

/** What a new channel of this provider starts with. */
export const connectionDefaults = (type: string, declared: readonly ConfigField[] | undefined) =>
  Object.fromEntries(
    ownFields(declared).flatMap(({ name, secret }) => {
      const { initial } = hintOf(type, name);
      return secret || initial === undefined ? [] : [[name, initial]];
    }),
  );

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
 * What the form does not draw is never sent, so the server keeps it as it is.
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
      if (had === undefined || had === null || had === "") return [];
      // The server holds a shaped field to its shape, and an empty one has none:
      // left out, it keeps what it has.
      if (stored && hintOf(stored.type, name).pattern) return [];
      return [[name, type === "number" ? null : ""]];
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

/** A provider a new channel may be made with, and the fields it asks for. */
export interface ProviderChoice {
  type: string;
  kind: Kind;
  fields: readonly ConfigField[];
}

/**
 * The providers a new channel may use: those Quarkino Core declares, then any
 * other a channel here already has. Where a channel of it exists, the server's
 * own list of its fields stands before the panel's.
 */
export function providersOf(channels: readonly Channel[]): ProviderChoice[] {
  const declared = new Map<string, Channel>();
  for (const channel of channels)
    if (channel.configFields && channel.configFields.length > 0 && !declared.has(channel.type))
      declared.set(channel.type, channel);
  const known = PROVIDERS.map(({ type, kind, fields }) => ({
    type,
    kind,
    fields: declared.get(type)?.configFields ?? fields,
  }));
  const others = [...declared.values()]
    .filter(({ type }) => !PROVIDERS.some((provider) => provider.type === type))
    .map(({ type, kind, configFields }) => ({ type, kind, fields: configFields! }));
  return [...known, ...others];
}

/** A provider's name in words, or its code where the panel does not know it. */
export const providerName = (type: string, reading: Reading) =>
  PROVIDERS.some((provider) => provider.type === type)
    ? reading.words(`provider-name.${type}`)
    : type;

/** One line on what the provider is, where the panel knows it. */
export const providerAbout = (type: string, reading: Reading) =>
  PROVIDERS.some((provider) => provider.type === type)
    ? reading.words(`provider-about.${type}`)
    : undefined;
