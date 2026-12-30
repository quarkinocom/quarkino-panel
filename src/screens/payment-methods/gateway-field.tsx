"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { FormField, FormFieldBoundary } from "@/components/ui/form-field";
import { getField, registerField, type FieldControlProps } from "@/lib/forms/registry";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import { validateField } from "@/lib/forms/validate";
import type { Reading } from "@/lib/pages/binding";
import { describedFields, humanised, type NamedField } from "@/lib/pages/described-fields";
import { usePage } from "@/lib/pages/PageProvider";

import {
  asGateway,
  credentialsOf,
  GATEWAY,
  labelsOf,
  providerOf,
  settingsOf,
  type GatewayValue,
  type Method,
  type Provider,
} from "./gateway";
import { Registrations } from "./Registrations";

/** The providers as the screen has read them. */
export interface ProvidersRead {
  providers?: readonly Provider[];
  loading: boolean;
  failed: boolean;
}

type State = "unchosen" | "loading" | "failed" | "unknown" | "ready";

/** What the control is drawn from, worked out where the providers and the form's values meet. */
interface GatewayConfig {
  state: State;
  credentials: FieldMetadata[];
  settings: FieldMetadata[];
  /** `null`: the provider declares nothing about them; `[]`: it holds none. */
  declaresCredentials: boolean;
  declaresSettings: boolean;
  provider: Provider | undefined;
}

/** The provider the form names, or the method's own before the form is touched. */
const chosenKey = (values: FormValues, method: Method | undefined) =>
  typeof values.providerKey === "string" && values.providerKey
    ? values.providerKey
    : method?.providerKey;

export function gatewayConfig(
  read: ProvidersRead,
  reading: Reading,
  method: Method | undefined,
  values: FormValues,
): GatewayConfig {
  const key = chosenKey(values, method);
  const provider = providerOf(read.providers, key);
  const labels = labelsOf(provider);
  // What the server says it holds. A value is never read back, only the name.
  const held = method?.credentialFields ?? [];
  const label = ({ name }: { name: string }) => labels.get(name) ?? humanised(name);
  const kept = reading.words("credential-kept");
  const state: State = !key
    ? "unchosen"
    : provider
      ? "ready"
      : read.loading
        ? "loading"
        : read.failed
          ? "failed"
          : "unknown";
  // A method can be saved without what it needs: it stays incomplete, and no
  // payer sees it. So nothing here is held back, and what is needed says so.
  const optional = (field: NamedField): NamedField => ({ ...field, required: false });
  const needed = new Set(
    [...credentialsOf(provider), ...settingsOf(provider)].flatMap(({ name, required }) =>
      required ? [name] : [],
    ),
  );
  return {
    state,
    credentials: describedFields(
      credentialsOf(provider).map(optional),
      {
        label,
        help: ({ name }) => {
          if (held.includes(name)) return reading.words("credential-set");
          return reading.words(needed.has(name) ? "credential-needed" : "credential-not-set");
        },
        kept,
      },
      { holds: (name) => held.includes(name) },
    ),
    settings: describedFields(settingsOf(provider).map(optional), {
      label,
      help: ({ name }) => (needed.has(name) ? reading.words("setting-needed") : undefined),
      kept,
    }),
    declaresCredentials: Boolean(provider?.credentialFields),
    declaresSettings: Boolean(provider?.settingFields),
    provider,
  };
}

const configOf = (field: FieldMetadata) => field.config as unknown as GatewayConfig | undefined;

/** Whether every declared field holds what it should. */
function validateGateway(value: unknown, field: FieldMetadata) {
  const config = configOf(field);
  if (!config) return null;
  const own = asGateway(value);
  const wrong =
    config.credentials.some((one) => validateField(one, own.credentials[one.key] ?? "")) ||
    config.settings.some((one) => validateField(one, own.settings[one.key]));
  return wrong ? { key: "fix-marked" } : null;
}

export function Group({
  legend,
  fields,
  values,
  shown,
  onTouch,
  onPut,
  disabled,
  path,
}: {
  legend: string;
  fields: readonly FieldMetadata[];
  values: Record<string, unknown>;
  shown: (key: string) => boolean;
  onTouch: (key: string) => void;
  onPut: (key: string, value: unknown) => void;
  disabled?: boolean;
  path: string;
}) {
  const tForms = useTranslations("forms");
  return (
    <fieldset className="flex min-w-0 flex-col gap-4">
      <legend className="text-theme-sm text-foreground mb-3 font-medium">{legend}</legend>
      {fields.map((field) => {
        const entry = getField(field.type);
        const Control = entry?.control;
        if (!entry || !Control) return null;
        const now = entry.parse
          ? entry.parse(values[field.key], field)
          : (values[field.key] ?? entry.empty?.(field));
        const issue = shown(field.key) ? validateField(field, now) : null;
        return (
          <FormField
            key={field.key}
            label={field.label}
            description={field.help ?? undefined}
            error={issue ? tForms(`errors.${issue.key}`, issue.values) : undefined}
            required={field.required}
            disabled={disabled}
          >
            <Control
              field={field}
              value={now}
              path={`${path}.${field.key}`}
              disabled={disabled}
              onChange={(next: unknown) =>
                onPut(field.key, entry.serialise ? entry.serialise(next, field) : next)
              }
              onBlur={() => onTouch(field.key)}
            />
          </FormField>
        );
      })}
    </fieldset>
  );
}

/**
 * A gateway's credentials and settings, each a control of its own, as the
 * chosen provider declares them. A credential is never shown: it says whether
 * one is held, and its box stays empty, which keeps it.
 */
function GatewayField({ field, value, onChange, disabled, path }: FieldControlProps<GatewayValue>) {
  const config = configOf(field);
  const own = asGateway(value);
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

  return (
    <div ref={root} className="flex min-w-0 flex-col gap-6">
      {config && (
        <GatewayParts
          config={config}
          own={own}
          onChange={onChange}
          disabled={disabled}
          path={path}
          shown={(key) => submitted || touched.has(key)}
          onTouch={(key) => setTouched(new Set([...touched, key]))}
        />
      )}
    </div>
  );
}

function GatewayParts({
  config,
  own,
  onChange,
  disabled,
  path,
  shown,
  onTouch: touch,
}: {
  config: GatewayConfig;
  own: GatewayValue;
  onChange: (next: GatewayValue) => void;
  disabled?: boolean;
  path: string;
  shown: (key: string) => boolean;
  onTouch: (key: string) => void;
}) {
  const { words } = usePage().reading;
  const muted = (text: string) => <p className="text-theme-sm text-foreground-muted">{text}</p>;

  if (config.state !== "ready") {
    if (config.state === "failed") {
      return (
        <Alert
          variant="warning"
          title={words("gateway-unread")}
          message={words("gateway-unread-body")}
        />
      );
    }
    return muted(words(`gateway-${config.state}`));
  }

  return (
    <FormFieldBoundary>
      <div className="flex flex-col gap-6">
        {config.provider?.registrations?.length ? (
          <section className="flex flex-col gap-3">
            <h3 className="text-theme-sm text-foreground font-medium">{words("register")}</h3>
            <Registrations provider={config.provider} settings={own.settings} />
          </section>
        ) : null}
        {config.credentials.length > 0 ? (
          <Group
            legend={words("gateway-credentials")}
            fields={config.credentials}
            values={own.credentials}
            shown={shown}
            onTouch={touch}
            onPut={(key, next) =>
              onChange({
                ...own,
                credentials: { ...own.credentials, [key]: typeof next === "string" ? next : "" },
              })
            }
            disabled={disabled}
            path={`${path}.credentials`}
          />
        ) : (
          muted(words(config.declaresCredentials ? "gateway-no-credentials" : "gateway-silent"))
        )}
        {config.settings.length > 0 ? (
          <Group
            legend={words("gateway-options")}
            fields={config.settings}
            values={own.settings}
            shown={shown}
            onTouch={touch}
            onPut={(key, next) => onChange({ ...own, settings: { ...own.settings, [key]: next } })}
            disabled={disabled}
            path={`${path}.settings`}
          />
        ) : (
          muted(words(config.declaresSettings ? "gateway-no-settings" : "gateway-silent-settings"))
        )}
      </div>
    </FormFieldBoundary>
  );
}

registerField<GatewayValue>(
  GATEWAY,
  {
    control: GatewayField,
    empty: () => ({ settings: {}, credentials: {} }),
    parse: asGateway,
    isEmpty: () => false,
    validate: validateGateway,
  },
  // A reload while developing runs this module again.
  { replace: true },
);
