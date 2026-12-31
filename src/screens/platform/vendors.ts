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
import { describedWhole } from "@/lib/pages/described-fields";

import { ACCOUNT, accountConfig, asAccount, settingsOf } from "./vendor-account";

export type Vendor = Row<"listAutomationProviders", "providers">;
export type Purpose = Vendor["purpose"];
export type Adapter = Answer<"listAutomationProviders">["adapters"][number];
type Quality = Row<"getSuggestionQuality", "actions">;

/** The adapter an ordinary key works with, which a new vendor opens on. */
const ORDINARY = "openai_compatible";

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
    // The figure in the reporting currency, and beside it what has no rate into that one.
    m: {
      value: ({ costMinorPerKept, currencyCode, costs, leftOutCurrencies }, { money, words }) => {
        const apart = costs.filter((one) => leftOutCurrencies.includes(one.currencyCode));
        const said = [{ costMinorPerKept, currencyCode }, ...apart].flatMap((one) =>
          one.costMinorPerKept === null ? [] : [money(one.costMinorPerKept, one.currencyCode)],
        );
        return said.join(" + ") || words("quality.nothing-kept");
      },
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

/** What a row may name, as the server lists it, and the currency its price is in. */
export interface AdaptersRead {
  adapters?: readonly Adapter[];
  currency?: string;
  loading: boolean;
  failed: boolean;
}

const adapterOf = (
  { adapters }: AdaptersRead,
  providerKey: unknown,
  purpose: unknown,
): Adapter | undefined =>
  adapters?.find((one) => one.providerKey === providerKey && one.purpose === purpose);

/**
 * The account's part of a write. Settings go whole, because the server replaces
 * them: what the adapter does not declare is carried as it was. A key goes only
 * when one was typed, and the server keeps the one it holds.
 */
function accountRequest(
  adapter: Adapter | undefined,
  values: FormValues,
  stored?: Vendor,
): { settings?: Record<string, unknown>; credentials?: Record<string, string> } {
  // Nothing was drawn for one the server did not describe, so nothing stored is touched.
  if (!adapter) return {};
  const { settings, credentials } = asAccount(values.account);
  const typed = Object.fromEntries(
    Object.entries(credentials).filter(([, value]) => value.trim() !== ""),
  );
  return {
    ...(adapter.settingFields && {
      settings: describedWhole(
        settingsOf(adapter),
        settings,
        stored?.settings as Record<string, unknown> | undefined,
      ),
    }),
    ...(Object.keys(typed).length > 0 && { credentials: typed }),
  };
}

const fieldsFor = (read: AdaptersRead): FieldBindings => ({
  name: { name: "name", rules: { maxLength: 120 } },
  // The credentials and settings the chosen adapter declares, each its own control.
  account: {
    name: "account",
    control: ACCOUNT,
    follows: true,
    errors: [
      "settings",
      "credentials",
      "automation.provider_credentials_missing",
      "automation.provider_settings_missing",
    ],
    config: (reading, about: Vendor | { purpose?: Purpose } | undefined, values) => {
      const vendor = about && "id" in about ? about : undefined;
      return accountConfig(
        read,
        adapterOf(
          read,
          vendor?.providerKey ?? values.providerKey,
          vendor?.purpose ?? values.purpose,
        ),
        vendor?.credentialFields ?? [],
        values.enabled === true,
        reading,
      ) as unknown as Readonly<Record<string, unknown>>;
    },
  },
  position: { name: "position", rules: { min: 0, max: 100 } },
  enabled: { name: "enabled" },
});

/** Opened from the page's head, or for the one purpose that has no vendor. */
export const newVendor = (
  read: AdaptersRead,
): FormDialogBinding<{ purpose?: Purpose } | undefined> => ({
  kind: "form",
  fields: {
    ...fieldsFor(read),
    purpose: {
      name: "purpose",
      values: { translation: "translation", assist: "assist", vision: "vision" },
      errors: ["automation.provider_wrong_purpose"],
    },
    key: { name: "key", rules: { maxLength: 64 }, errors: ["automation.provider_key_exists"] },
    providerKey: {
      name: "providerKey",
      follows: true,
      errors: ["automation.provider_unknown"],
      choices: {
        operation: listAutomationProviders,
        pick: ({ adapters }: Answer<"listAutomationProviders">) => adapters,
        choice: ({ providerKey, purpose, label }: Adapter, _page, _about, _reading, values) =>
          purpose === values.purpose ? { value: providerKey, label } : null,
      },
    },
  },
  initial: (about) => ({
    purpose: about?.purpose ?? "translation",
    providerKey: ORDINARY,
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
      ...accountRequest(adapterOf(read, values.providerKey, values.purpose), values),
    } satisfies Body<"createAutomationProvider">,
  }),
});

export const editVendor = (read: AdaptersRead): FormDialogBinding<Vendor> => ({
  kind: "form",
  values: ({ name }) => ({ name }),
  fields: fieldsFor(read),
  initial: ({ name, enabled, position, settings }) => ({
    name,
    enabled,
    position,
    account: { settings, credentials: {} },
  }),
  request: (values, _page, vendor) => ({
    params: { id: vendor.id },
    body: {
      name: text(values.name),
      position: figure(values.position) ?? 0,
      enabled: values.enabled === true,
      ...accountRequest(adapterOf(read, vendor.providerKey, vendor.purpose), values, vendor),
    } satisfies Body<"updateAutomationProvider">,
  }),
});

export const deleteVendor: ConfirmDialogBinding<Vendor> = {
  kind: "confirm",
  values: ({ name, purpose }, reading) => ({ name, purpose: purposeName(purpose, reading) }),
  request: ({ id }) => ({ params: { id } }),
};
