"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Input } from "@/components/ui/input";
import { RepeaterInput, type RepeaterColumn } from "@/components/ui/repeater-input";
import { identifierProps } from "@/lib/format";
import type { KeyValuePair } from "@/lib/forms/key-value";

export type { KeyValuePair };

export interface KeyValueInputProps {
  value: readonly KeyValuePair[];
  onChange: (pairs: KeyValuePair[]) => void;
  /** The key column's heading. Defaults to the panel's own word. */
  keyHeader?: string;
  /** The value column's heading. Defaults to the panel's own word. */
  valueHeader?: string;
  /** Draw the column headings. They are still read aloud when hidden. */
  headers?: boolean;
  min?: number;
  max?: number;
  addLabel?: string;
  disabled?: boolean;
  readOnly?: boolean;
  invalid?: boolean;
  className?: string;
}

/**
 * Pairs of text: a header and its value, a label and its code.
 *
 * Two columns of a `RepeaterInput`, and nothing more: the key is a Latin
 * identifier, so it is left to right, monospaced and at the page's reading
 * start like every other identifier here, and the value follows its own text.
 * Duplicate keys are not refused by the control (an operator mid-edit has
 * two for a moment); `hasDuplicateKeys` is what a form asks at submit.
 */
export function KeyValueInput({
  value,
  onChange,
  keyHeader,
  valueHeader,
  ...rest
}: KeyValueInputProps) {
  const t = useTranslations("key-value");

  const columns = React.useMemo<RepeaterColumn<KeyValuePair>[]>(
    () => [
      {
        key: "key",
        header: keyHeader ?? t("key"),
        render: ({ row, label, update, disabled, readOnly, invalid }) => (
          <Input
            {...identifierProps()}
            valueStart="page"
            aria-label={label}
            value={row.key}
            disabled={disabled}
            readOnly={readOnly}
            invalid={invalid}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => update({ ...row, key: event.target.value })}
          />
        ),
      },
      {
        key: "value",
        header: valueHeader ?? t("value"),
        render: ({ row, label, update, disabled, readOnly, invalid }) => (
          <Input
            dir="auto"
            aria-label={label}
            value={row.value}
            disabled={disabled}
            readOnly={readOnly}
            invalid={invalid}
            autoComplete="off"
            onChange={(event) => update({ ...row, value: event.target.value })}
          />
        ),
      },
    ],
    [keyHeader, valueHeader, t],
  );

  return (
    <RepeaterInput<KeyValuePair>
      {...rest}
      value={value}
      onChange={onChange}
      columns={columns}
      createRow={() => ({ key: "", value: "" })}
    />
  );
}
