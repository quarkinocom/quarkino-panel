import { useTranslations } from "next-intl";

import type { Answer } from "@/lib/api/shapes";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import type { Reading } from "@/lib/pages/binding";
import {
  describedChanges,
  describedFields,
  describedRebinds,
  describedValues,
  humanised,
  type DescribedWording,
} from "@/lib/pages/described-fields";
import { FIELD_TYPES } from "@/lib/pages/field-types";

import { holdsSecret, type Channel, type ConfigField } from "./notifications";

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
export const routingFields = ({ words }: Reading, kind: string): FieldMetadata[] => [
  // Everybody has an inbox: there is no address to be taken or left.
  ...(kind === "inbox"
    ? []
    : [
        {
          key: "destinationMatch",
          type: FIELD_TYPES.tags,
          label: words("dest"),
          help: words("dest-help"),
          required: false,
          config: { max: 50 },
        },
      ]),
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

/** Whether the screen has words under a key of its own. */
export type HasWords = (key: string) => boolean;

/** Asks the screen's own words, which a plugin's field may not have. */
export function useHasWords(): HasWords {
  const t = useTranslations("screens.notifications");
  return (key) => t.has(`words.${key}`);
}

/**
 * A key file's private key runs over many lines, and a one-line box drops the
 * breaks. The providers' declarations do not say which secret is one.
 */
const MANY_LINES: ReadonlySet<string> = new Set(["privateKey"]);

/** The last part of a key the server names a sentence by. */
const tail = (key: string | undefined) => key?.slice(key.lastIndexOf(".") + 1);

/**
 * The words for a provider's fields. The server names each by a key of its own
 * catalogue and sends no words, so the panel says what it knows by the field's
 * name, and a field only a module declares is called by its name, made readable.
 */
export function wordingOf({ words }: Reading, has: HasWords): DescribedWording {
  const own = (key: string) => (has(key) ? words(key) : undefined);
  return {
    label: ({ name }) => own(`field.${name}`) ?? humanised(name),
    help: (field) => {
      const parts = [
        own(`hint.${field.name}`),
        field.secret || field.kind === "secret" ? words("secret-help") : undefined,
      ].filter((part): part is string => Boolean(part));
      return parts.length > 0 ? parts.join(" ") : undefined;
    },
    placeholder: ({ name }) => own(`example.${name}`),
    option: ({ name }, value) => own(`option.${name}.${value}`) ?? value,
    shape: ({ patternMessageKey }) => {
      const key = tail(patternMessageKey);
      return key ? own(`shape.${key}`) : undefined;
    },
    kept: words("keep-secret"),
    rebinds: () => words("rebinds-help"),
  };
}

/** What the server holds of a secret on this channel: only that there is one. */
const holdsOn = (stored: Channel | undefined) => (name: string) =>
  stored !== undefined && holdsSecret(stored.config, name);

/** What drawing a provider's fields needs past the fields themselves. */
export interface ConnectionContext {
  /** The channel they are changed on. What it holds of a secret is only that there is one. */
  stored?: Channel;
  has: HasWords;
}

/**
 * The provider's own fields, as one group under `config`: that is where the
 * request has them, so a refusal of one lands on it.
 */
export function connectionFields(
  declared: readonly ConfigField[] | undefined,
  reading: Reading,
  { stored, has }: ConnectionContext,
): FieldMetadata[] {
  const fields = describedFields(declared, wordingOf(reading, has), {
    stored: stored?.config,
    holds: holdsOn(stored),
    multiline: ({ name }) => MANY_LINES.has(name),
  });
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

/** Whether a secret held here is only good for where some field says. */
export const scopesHeldSecret = (channel: Channel) =>
  (channel.configFields ?? []).some(({ scopesSecret }) => scopesSecret) &&
  (channel.configFields ?? []).some(
    ({ name, secret, kind, systemOwned }) =>
      (secret || kind === "secret") && !systemOwned && holdsOn(channel)(name ?? ""),
  );

/**
 * The secrets to type again before the server takes these values: the held
 * ones, once a field they are scoped to is changed. Its labels, in words.
 */
export const secretsToRetype = (
  channel: Channel,
  values: unknown,
  reading: Reading,
  has: HasWords,
): string[] =>
  describedRebinds(channel.configFields, values, {
    stored: channel.config,
    holds: holdsOn(channel),
  }).map((field) => wordingOf(reading, has).label(field));

/** What the form opens on. A secret is never among it. */
export const connectionOf = ({ configFields, config }: Channel): FormValues =>
  describedValues(configFields, config);

/**
 * The values as the request has them. An empty secret is left out, which keeps
 * the one there is. Another field emptied on a stored channel is sent as `null`,
 * which clears it. What the form does not draw is never sent, so the server
 * keeps it as it is.
 */
export const configFrom = (
  declared: readonly ConfigField[] | undefined,
  values: unknown,
  stored?: Channel,
): Record<string, unknown> => describedChanges(declared, values, stored?.config);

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
  kind: string;
  /** Its name in the reader's language, as the core has it. */
  name: string;
  fields: readonly ConfigField[];
  /** The feature that has to be on first, where it is off. */
  featureOff: string | null;
}

/** The providers a new channel may use, as the server lists them, a module's included. */
export const providersOf = (answer: Answer<"listNotificationProviders">): ProviderChoice[] =>
  answer.channels.flatMap(({ kind, providers, featureOff }) =>
    providers.map(({ type, configFields, localizedLabel }) => ({
      type,
      kind,
      name: localizedLabel || type,
      fields: configFields,
      featureOff,
    })),
  );

/** One line on what the provider is, where the panel knows it. */
export const providerAbout = (type: string, { words }: Reading, has: HasWords) =>
  has(`provider-about.${type}`) ? words(`provider-about.${type}`) : undefined;
