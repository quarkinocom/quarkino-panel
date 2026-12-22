"use client";
import * as React from "react";

import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { RepeaterInput } from "@/components/ui/repeater-input";
import { Switch } from "@/components/ui/switch";
import { registerField, type FieldControlProps } from "@/lib/forms/registry";
import { usePage } from "@/lib/pages/PageProvider";

export const SETTINGS = "SHIPPING_SETTINGS";

/**
 * One setting of a carrier: its name and its value, which keeps its own type. A
 * number stays a number and a yes stays a yes, where pairs of words would send
 * every one of them back as text. A value that is itself a list or a group of
 * values is shown, not edited, and sent back as it came.
 */
export interface Setting {
  key: string;
  value: unknown;
}

type Kind = "text" | "number" | "yes-no" | "kept";

const kindOf = (value: unknown): Kind =>
  typeof value === "number"
    ? "number"
    : typeof value === "boolean"
      ? "yes-no"
      : value !== null && typeof value === "object"
        ? "kept"
        : "text";

/** The same value, as another kind holds it. */
const asKind = (value: unknown, kind: Kind): unknown => {
  if (kind === "number") {
    const number = typeof value === "string" ? Number(value.trim()) : Number.NaN;
    return Number.isFinite(number) && String(value).trim() !== "" ? number : null;
  }
  if (kind === "yes-no") return value === true || value === "true";
  return value === null || value === undefined ? "" : String(value);
};

export const asSettings = (value: unknown): Setting[] =>
  Array.isArray(value)
    ? value.filter(
        (one): one is Setting =>
          Boolean(one) && typeof one === "object" && typeof (one as Setting).key === "string",
      )
    : [];

/** A carrier's settings as rows, in the order the server keeps them. */
export const settingRows = (settings: Record<string, unknown> | undefined | null): Setting[] =>
  Object.entries(settings ?? {}).map(([key, value]) => ({ key, value }));

/** The rows as the server keeps them. A row with no name is left out. */
export const settingsOf = (rows: unknown): Record<string, unknown> =>
  Object.fromEntries(
    asSettings(rows)
      .filter(({ key }) => key.trim())
      .map(({ key, value }) => [key.trim(), value]),
  );

/** `duplicate-keys` for a name used twice, `rows-invalid` for a number left empty. */
export function validateSettings(value: unknown) {
  const named = asSettings(value).filter(({ key }) => key.trim());
  const names = named.map(({ key }) => key.trim());
  if (new Set(names).size !== names.length) return { key: "duplicate-keys" };
  return named.some(({ value: one }) => one === null) ? { key: "rows-invalid" } : null;
}

function SettingsField({ value, onChange, disabled }: FieldControlProps<Setting[]>) {
  const { words } = usePage().reading;
  const kinds: Kind[] = ["text", "number", "yes-no"];
  return (
    <RepeaterInput<Setting>
      value={asSettings(value)}
      onChange={onChange}
      createRow={() => ({ key: "", value: "" })}
      addLabel={words("setting-add")}
      disabled={disabled}
      columns={[
        {
          key: "key",
          header: words("setting-name"),
          render: (cell) => (
            <Input
              aria-label={cell.label}
              dir="ltr"
              spellCheck={false}
              disabled={cell.disabled || kindOf(cell.row.value) === "kept"}
              value={cell.row.key}
              onChange={(event) => cell.update({ ...cell.row, key: event.target.value })}
            />
          ),
        },
        {
          key: "kind",
          header: words("setting-type"),
          render: (cell) => {
            const kind = kindOf(cell.row.value);
            if (kind === "kept") {
              return <Input aria-label={cell.label} readOnly value={words("setting-kind.kept")} />;
            }
            return (
              <NativeSelect
                aria-label={cell.label}
                disabled={cell.disabled}
                value={cell.row.value === null ? "number" : kind}
                onChange={(event) =>
                  cell.update({
                    ...cell.row,
                    value: asKind(cell.row.value, event.target.value as Kind),
                  })
                }
              >
                {kinds.map((one) => (
                  <option key={one} value={one}>
                    {words(`setting-kind.${one}`)}
                  </option>
                ))}
              </NativeSelect>
            );
          },
        },
        {
          key: "value",
          header: words("setting-value"),
          render: (cell) => {
            const { value: now } = cell.row;
            if (now === null || typeof now === "number") {
              return (
                <NumberInput
                  aria-label={cell.label}
                  controls={false}
                  disabled={cell.disabled}
                  value={now}
                  onChange={(next) => cell.update({ ...cell.row, value: next })}
                />
              );
            }
            if (typeof now === "boolean") {
              return (
                <Switch
                  aria-label={cell.label}
                  disabled={cell.disabled}
                  checked={now}
                  onCheckedChange={(next) => cell.update({ ...cell.row, value: next === true })}
                />
              );
            }
            if (typeof now === "object") {
              return <Input aria-label={cell.label} readOnly value={words("setting-kept")} />;
            }
            return (
              <Input
                aria-label={cell.label}
                dir="ltr"
                spellCheck={false}
                disabled={cell.disabled}
                value={String(now ?? "")}
                onChange={(event) => cell.update({ ...cell.row, value: event.target.value })}
              />
            );
          },
        },
      ]}
    />
  );
}

registerField<Setting[]>(
  SETTINGS,
  {
    control: SettingsField,
    empty: () => [],
    parse: asSettings,
    isEmpty: (value) => asSettings(value).length === 0,
    validate: validateSettings,
  },
  // A reload while developing runs this module again.
  { replace: true },
);
