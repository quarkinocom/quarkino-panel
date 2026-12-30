import type { Answer, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import { describedChanges, describedWhole, type NamedField } from "@/lib/pages/described-fields";

/**
 * A gateway's configuration as its provider declares it.
 *
 * Which providers there are, and which credentials and settings each one holds,
 * is the server's answer (`providers` beside the methods). Nothing here names a
 * provider or a field: the form is drawn from that answer, so a gateway the
 * server adds is configured the day it is installed.
 */

export type Method = Row<"listPaymentMethods", "methods">;
export type Provider = NonNullable<Answer<"listPaymentMethods">["providers"]>[number];
type DeclaredField = NonNullable<Provider["credentialFields"]>[number];

/** What the form holds for the gateway: the settings and the credentials typed. */
export interface GatewayValue {
  settings: Record<string, unknown>;
  credentials: Record<string, string>;
}

/** The control that draws it, by name in the field registry. */
export const GATEWAY = "PAYMENT_GATEWAY";

const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

export const asGateway = (value: unknown): GatewayValue => {
  const own = record(value);
  const credentials = Object.fromEntries(
    Object.entries(record(own.credentials)).flatMap(([key, typed]) =>
      typeof typed === "string" ? [[key, typed]] : [],
    ),
  );
  return { settings: { ...record(own.settings) }, credentials };
};

/** One declared field in the shape the described-fields module draws. */
function described(field: DeclaredField, secret: boolean): NamedField {
  return {
    name: field.key,
    labelKey: field.labelKey,
    required: field.required,
    kind: secret
      ? "secret"
      : field.type === "boolean"
        ? "boolean"
        : field.type === "url"
          ? "url"
          : "text",
    ...(field.type === "boolean" ? { type: "boolean" as const } : {}),
    ...(field.type === "multiline" ? { multiline: true } : {}),
    secret,
  };
}

/** The credentials a provider declares. Every one is write-only, whatever its type. */
export const credentialsOf = (provider: Provider | undefined): NamedField[] =>
  (provider?.credentialFields ?? []).map((field) => described(field, true));

/** The non-secret settings a provider declares. */
export const settingsOf = (provider: Provider | undefined): NamedField[] =>
  (provider?.settingFields ?? []).map((field) => described(field, false));

/** The server's own words for a declared field, in the operator's language. */
export const labelsOf = (provider: Provider | undefined): ReadonlyMap<string, string> =>
  new Map(
    [...(provider?.credentialFields ?? []), ...(provider?.settingFields ?? [])].map(
      ({ key, label }) => [key, label],
    ),
  );

/** Among the settings of every gateway that sends the payer to a page of its own, and of no other. */
const RETURN_ADDRESS = "callback_url";

/**
 * Whether a payer leaves for the gateway's own page. None of those gives money
 * back through the gateway, and the answer has no field that says so: it is read
 * from the return address that only they take.
 */
export const redirects = (provider: Provider | undefined): boolean =>
  (provider?.settingFields ?? []).some(({ key }) => key === RETURN_ADDRESS);

/** The domain of the return address filled in, which is the one to register in place of the API's. */
export function returnDomain(settings: Record<string, unknown> | undefined): string | null {
  const address = settings?.[RETURN_ADDRESS];
  if (typeof address !== "string") return null;
  try {
    return new URL(address).host || null;
  } catch {
    return null;
  }
}

/** What a provider is called, by the server alone. Until it is read, its key. */
export const providerName = (providers: readonly Provider[] | undefined, key: string): string =>
  providerOf(providers, key)?.localizedLabel || key;

/** The words for what a required field left out is, by its place in the method. */
export const missingOf = (provider: Provider | undefined, method: Method) => {
  const labels = labelsOf(provider);
  return method.missingFields.map((place) => ({
    place,
    label: labels.get(place.slice(place.indexOf(".") + 1)) ?? place,
  }));
};

/** The provider a form or a method names, among those the server answered. */
export const providerOf = (
  providers: readonly Provider[] | undefined,
  key: unknown,
): Provider | undefined =>
  typeof key === "string" ? providers?.find((provider) => provider.key === key) : undefined;

/**
 * The gateway's part of a write.
 *
 * - Credentials go only as typed: the server lays them over what it holds, and
 *   an empty one keeps the stored value.
 * - Settings go whole, because the server replaces them. What the provider does
 *   not declare is carried as it was stored; a declared one emptied is dropped.
 *   On an edit they go only when they changed.
 * - A provider the server did not describe sends neither, so nothing stored is
 *   touched.
 */
export function gatewayRequest(
  provider: Provider | undefined,
  values: FormValues,
  stored?: Pick<Method, "settings">,
): { settings?: Record<string, unknown>; credentials?: Record<string, string> } {
  if (!provider) return {};
  const own = asGateway(values.gateway);
  const credentials = describedChanges(credentialsOf(provider), own.credentials) as Record<
    string,
    string
  >;
  const before = record(stored?.settings);
  const settings = stored
    ? describedWhole(settingsOf(provider), own.settings, before)
    : describedChanges(settingsOf(provider), own.settings);
  // A switch never stored reads as off, so leaving it off is no change.
  for (const [key, now] of Object.entries(settings)) {
    if (now === false && !(key in before)) delete settings[key];
  }
  const sendSettings = stored
    ? JSON.stringify(settings) !== JSON.stringify(before)
    : Object.keys(settings).length > 0;
  return {
    ...(sendSettings ? { settings } : {}),
    ...(Object.keys(credentials).length > 0 ? { credentials } : {}),
  };
}
