"use client";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { FormFieldBoundary } from "@/components/ui/form-field";
import { registerField, type FieldControlProps } from "@/lib/forms/registry";
import type { FieldMetadata } from "@/lib/forms/types";
import { validateField } from "@/lib/forms/validate";
import type { Reading } from "@/lib/pages/binding";
import { describedFields, type NamedField } from "@/lib/pages/described-fields";
import { usePage } from "@/lib/pages/PageProvider";
import { Group } from "@/screens/payment-methods/gateway-field";

import type { Adapter, AdaptersRead } from "./vendors";

/**
 * An account with a model vendor, as its adapter declares it: which credentials
 * and settings there are is the server's answer, so an adapter it adds is filled
 * in here the day it is installed.
 */
export const ACCOUNT = "MODEL_VENDOR_ACCOUNT";

export interface AccountValue {
  settings: Record<string, unknown>;
  credentials: Record<string, string>;
}

const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

export const asAccount = (value: unknown): AccountValue => {
  const own = record(value);
  return {
    settings: { ...record(own.settings) },
    credentials: Object.fromEntries(
      Object.entries(record(own.credentials)).flatMap(([key, typed]) =>
        typeof typed === "string" ? [[key, typed]] : [],
      ),
    ),
  };
};

/** The price's own setting: its currency is the instance's, which the answer names beside it. */
const PRICE = "pricePerMillionMinor";

export const settingsOf = ({ settingFields }: Pick<Adapter, "settingFields">): NamedField[] =>
  (settingFields ?? []).map(({ name, type, kind, required, min, max, pattern }) => ({
    name,
    type,
    kind,
    required,
    min,
    max,
    pattern,
  }));

interface AccountConfig {
  state: "loading" | "failed" | "unknown" | "ready";
  /** The adapter says nothing of its settings, so none can be asked for. */
  silent: boolean;
  credentials: FieldMetadata[];
  settings: FieldMetadata[];
}

export function accountConfig(
  { loading, failed, currency }: AdaptersRead,
  adapter: Adapter | undefined,
  held: readonly string[],
  /** What is needed is asked for only of one that is to be on: the server keeps the rest as it is. */
  on: boolean,
  { words, locale }: Reading,
): AccountConfig {
  if (!adapter) {
    return {
      state: loading ? "loading" : failed ? "failed" : "unknown",
      silent: false,
      credentials: [],
      settings: [],
    };
  }
  const declared = new Map((adapter.settingFields ?? []).map((field) => [field.name, field]));
  const labels = new Map(adapter.credentialFields.map(({ name, label }) => [name, label]));
  const kept = words("key-kept");
  return {
    state: "ready",
    silent: adapter.settingFields === null,
    credentials: describedFields(
      adapter.credentialFields.map(({ name }) => ({ name, secret: true, required: on })),
      { label: ({ name }) => labels.get(name) ?? name, help: () => words("key-help"), kept },
      { holds: (name) => held.includes(name) },
    ),
    settings: describedFields(
      settingsOf(adapter).map((field) => ({ ...field, required: on && field.required === true })),
      {
        label: ({ name }) => declared.get(name)?.label ?? name,
        help: ({ name }) => {
          const { hint, default: usual } = declared.get(name) ?? {};
          const said = [
            hint,
            name === PRICE && currency ? words("price-in", { currency }) : null,
            usual === undefined
              ? null
              : words("usual", {
                  value:
                    typeof usual === "number"
                      ? new Intl.NumberFormat(locale).format(usual)
                      : String(usual),
                }),
          ].filter(Boolean);
          return said.length > 0 ? said.join(" ") : undefined;
        },
        shape: ({ name }) => declared.get(name)?.hint ?? undefined,
        kept,
      },
    ),
  };
}

const configOf = (field: FieldMetadata) => field.config as unknown as AccountConfig | undefined;

function AccountField({ field, value, onChange, disabled, path }: FieldControlProps<AccountValue>) {
  const { words } = usePage().reading;
  const config = configOf(field);
  const own = asAccount(value);
  const [touched, setTouched] = React.useState<ReadonlySet<string>>(new Set());
  const [submitted, setSubmitted] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null);

  // The form marks its own fields when it is sent; these are inside one of them.
  React.useEffect(() => {
    const form = root.current?.closest("form");
    if (!form) return;
    const mark = () => setSubmitted(true);
    form.addEventListener("submit", mark);
    return () => form.removeEventListener("submit", mark);
  }, []);

  const shown = (key: string) => submitted || touched.has(key);
  const touch = (key: string) => setTouched(new Set([...touched, key]));
  const muted = (text: string) => <p className="text-theme-sm text-foreground-muted">{text}</p>;

  return (
    <div ref={root} className="min-w-0">
      {!config || config.state === "loading" ? null : config.state === "failed" ? (
        <Alert
          variant="warning"
          title={words("adapters-unread")}
          message={words("adapters-help")}
        />
      ) : config.state === "unknown" ? (
        muted(words("adapter-unknown"))
      ) : (
        <FormFieldBoundary>
          <div className="flex flex-col gap-6">
            {config.credentials.length > 0 && (
              <Group
                legend={words("account-key")}
                fields={config.credentials}
                values={own.credentials}
                shown={shown}
                onTouch={touch}
                onPut={(key, next) =>
                  onChange({
                    ...own,
                    credentials: {
                      ...own.credentials,
                      [key]: typeof next === "string" ? next : "",
                    },
                  })
                }
                disabled={disabled}
                path={`${path}.credentials`}
              />
            )}
            {config.settings.length > 0 ? (
              <Group
                legend={words("account-settings")}
                fields={config.settings}
                values={own.settings}
                shown={shown}
                onTouch={touch}
                onPut={(key, next) =>
                  onChange({ ...own, settings: { ...own.settings, [key]: next } })
                }
                disabled={disabled}
                path={`${path}.settings`}
              />
            ) : (
              config.silent && muted(words("adapter-silent"))
            )}
          </div>
        </FormFieldBoundary>
      )}
    </div>
  );
}

registerField<AccountValue>(
  ACCOUNT,
  {
    control: AccountField,
    empty: () => ({ settings: {}, credentials: {} }),
    parse: asAccount,
    isEmpty: () => false,
    validate: (value, field) => {
      const config = configOf(field);
      if (!config) return null;
      const own = asAccount(value);
      const wrong =
        config.credentials.some((one) => validateField(one, own.credentials[one.key] ?? "")) ||
        config.settings.some((one) => validateField(one, own.settings[one.key]));
      return wrong ? { key: "fix-marked" } : null;
    },
  },
  // A reload while developing runs this module again.
  { replace: true },
);
