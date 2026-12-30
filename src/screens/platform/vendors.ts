import {
  getSuggestionQuality,
  listAssistActions,
  listAutomationProviders,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type {
  ActionBinding,
  ConfirmDialogBinding,
  FieldBindings,
  FormDialogBinding,
  Reading,
  TableBlockBinding,
} from "@/lib/pages/binding";

export type Vendor = Row<"listAutomationProviders", "providers">;
export type Purpose = Vendor["purpose"];
type Quality = Row<"getSuggestionQuality", "actions">;

/** The switches that have to be on before a vendor for each purpose is asked anything. */
export const FEATURES: Readonly<Record<Purpose, readonly string[]>> = {
  translation: ["content_automation"],
  assist: ["content_automation"],
  vision: ["content_automation", "image_description"],
};
export const PURPOSES = Object.keys(FEATURES) as Purpose[];

const missingOf = ({ credentialFields, requiredCredentialFields }: Vendor) =>
  requiredCredentialFields.filter((field) => !credentialFields.includes(field));

export type Readiness =
  { state: "none" | "feature" | "unknown" | "on" } | { state: "key" | "off"; vendor: Vendor };

/**
 * The first thing a purpose still lacks, in the order it is put right: a vendor,
 * its key, its switch, and the feature. `on` is the features that are on, and is
 * absent for somebody who may not read them.
 */
export function readinessOf(
  purpose: Purpose,
  vendors: readonly Vendor[],
  on: ReadonlySet<string> | undefined,
): Readiness {
  const own = vendors
    .filter((vendor) => vendor.purpose === purpose)
    .toSorted((a, b) => a.position - b.position);
  if (own.length === 0) return { state: "none" };
  if (!own.some(({ enabled }) => enabled)) {
    const whole = own.find((vendor) => missingOf(vendor).length === 0);
    return whole ? { state: "off", vendor: whole } : { state: "key", vendor: own[0]! };
  }
  if (!on) return { state: "unknown" };
  return { state: FEATURES[purpose].every((key) => on.has(key)) ? "on" : "feature" };
}

export const purposeName = (purpose: Purpose, { words }: Reading) => words(`purpose.${purpose}`);

export const vendors: TableBlockBinding<Vendor> = {
  kind: "table",
  operation: listAutomationProviders,
  pick: ({ providers }: Answer<"listAutomationProviders">) => providers,
  rowId: ({ id }) => id,
  rowName: ({ name }) => name,
  empty: "no-vendors",
  columns: {
    n: {
      value: ({ name, providerKey, position }, { words }) => ({
        title: name,
        subtitle:
          position === 0
            ? providerKey
            : words("position", { provider: providerKey, place: position }),
      }),
    },
    p: {
      value: ({ purpose }, reading) => ({ label: purposeName(purpose, reading), tone: "info" }),
    },
    c: {
      value: (vendor, { words, locale }) => {
        const list = new Intl.ListFormat(locale);
        const missing = missingOf(vendor);
        if (missing.length > 0) return words("missing", { fields: list.format(missing) });
        return vendor.credentialFields.length > 0
          ? words("stored", { fields: list.format(vendor.credentialFields) })
          : words("no-credentials");
      },
    },
    on: { value: ({ enabled }) => enabled, toggle: { on: "switch-on", off: "switch-off" } },
  },
};

export const quality: TableBlockBinding<Quality> = {
  kind: "table",
  operation: getSuggestionQuality,
  pick: ({ actions }: Answer<"getSuggestionQuality">) => actions,
  rowId: ({ actionKey }) => actionKey,
  rowName: ({ actionKey }) => actionKey,
  empty: "quality.none",
  columns: {
    a: {
      value: ({ actionKey }) => actionKey,
      names: {
        operation: listAssistActions,
        pick: ({ actions }: Answer<"listAssistActions">) => actions ?? [],
        choice: ({ key, label }: { key?: string; label?: string }) =>
          key ? { value: key, label: label ?? key } : null,
      },
    },
    c: { value: ({ calls }) => calls },
    k: { value: ({ accepted }) => accepted },
    e: { value: ({ edited }) => edited },
    d: { value: ({ discarded }) => discarded },
    i: { value: ({ unknown }) => unknown },
    // The answer names no currency, so the figure is not drawn as money.
    m: {
      value: ({ costMinorPerKept: cost }, { words, locale }) =>
        cost === null
          ? words("quality.nothing-kept")
          : words("quality.minor", { amount: new Intl.NumberFormat(locale).format(cost) }),
    },
  },
};

const turned = (enabled: boolean): ActionBinding<Vendor>["request"] => {
  return ({ id }) => ({
    params: { id },
    body: { enabled } satisfies Body<"updateAutomationProvider">,
  });
};
export const switching: Readonly<Record<string, ActionBinding<unknown>>> = {
  "switch-on": {
    when: (vendor: Vendor) => !vendor.enabled && missingOf(vendor).length === 0,
    held: (vendor: Vendor, { words, locale }: Reading) =>
      !vendor.enabled && missingOf(vendor).length > 0
        ? words("missing", { fields: new Intl.ListFormat(locale).format(missingOf(vendor)) })
        : null,
    request: turned(true),
  } as ActionBinding<unknown>,
  "switch-off": {
    when: (vendor: Vendor) => vendor.enabled,
    request: turned(false),
  } as ActionBinding<unknown>,
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const figure = (value: unknown) =>
  value === null || value === undefined || value === "" ? undefined : Number(value);

/** The vendor's settings as the form has them. What the form does not know is kept. */
const settingsOf = (values: FormValues, kept: Readonly<Record<string, unknown>> = {}) => {
  const others = Object.fromEntries(Object.entries(kept).filter(([key]) => !(key in fields)));
  const model = text(values.model);
  const timeoutMs = figure(values.timeoutMs);
  const pricePerMillionMinor = figure(values.pricePerMillionMinor);
  return {
    ...others,
    endpoint: text(values.endpoint),
    ...(model && { model }),
    ...(timeoutMs !== undefined && { timeoutMs }),
    ...(pricePerMillionMinor !== undefined && { pricePerMillionMinor }),
  };
};
/** Sent only when one was typed: the server keeps the key it holds. */
const credentialsOf = ({ apiKey }: FormValues) =>
  text(apiKey) ? { credentials: { apiKey: text(apiKey) } } : {};

const fields: FieldBindings = {
  name: { name: "name", rules: { maxLength: 120 } },
  endpoint: {
    name: "endpoint",
    rules: { pattern: "^https?://\\S+$", patternMessage: "endpoint-shape" },
    errors: ["settings.endpoint"],
  },
  apiKey: {
    name: "apiKey",
    autocomplete: "new-password",
    rules: { maxLength: 4096 },
    errors: ["credentials", "automation.provider_credentials_missing"],
  },
  model: { name: "model" },
  timeoutMs: { name: "timeoutMs", rules: { min: 1 } },
  pricePerMillionMinor: { name: "pricePerMillionMinor", rules: { min: 0 } },
  position: { name: "position", rules: { min: 0, max: 100 } },
  enabled: { name: "enabled" },
};

/** Opened from the page's head, or for the one purpose that has no vendor. */
export const newVendor: FormDialogBinding<{ purpose?: Purpose } | undefined> = {
  kind: "form",
  fields: {
    ...fields,
    purpose: {
      name: "purpose",
      values: { translation: "translation", assist: "assist", vision: "vision" },
      errors: ["automation.provider_wrong_purpose"],
    },
    key: { name: "key", rules: { maxLength: 64 }, errors: ["automation.provider_key_exists"] },
    // The only connection there is. The server's `echo` answers what it was sent, for tests.
    providerKey: {
      name: "providerKey",
      values: { "http-json": "http_json" },
      errors: ["automation.provider_unknown"],
    },
  },
  initial: (about) => ({
    purpose: about?.purpose ?? "translation",
    providerKey: "http_json",
    position: 0,
    enabled: true,
  }),
  request: (values) => ({
    body: {
      key: text(values.key),
      name: text(values.name),
      purpose: values.purpose as Purpose,
      providerKey: text(values.providerKey),
      position: figure(values.position) ?? 0,
      enabled: values.enabled === true,
      settings: settingsOf(values),
      ...credentialsOf(values),
    } satisfies Body<"createAutomationProvider">,
  }),
};

export const editVendor: FormDialogBinding<Vendor> = {
  kind: "form",
  values: ({ name }) => ({ name }),
  fields,
  initial: ({ name, enabled, position, settings }) => ({
    ...(settings as FormValues),
    name,
    enabled,
    position,
  }),
  request: (values, _page, { id, settings }) => ({
    params: { id },
    body: {
      name: text(values.name),
      position: figure(values.position) ?? 0,
      enabled: values.enabled === true,
      settings: settingsOf(values, settings as Record<string, unknown>),
      ...credentialsOf(values),
    } satisfies Body<"updateAutomationProvider">,
  }),
};

export const deleteVendor: ConfirmDialogBinding<Vendor> = {
  kind: "confirm",
  values: ({ name, purpose }, reading) => ({ name, purpose: purposeName(purpose, reading) }),
  request: ({ id }) => ({ params: { id } }),
};
