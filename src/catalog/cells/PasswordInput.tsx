import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import type { PasswordRule } from "@/components/ui/password-strength";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/**
 * A policy, not *the* policy. The base ships none — this is the catalogue
 * standing in for the fork that will declare one, and it is four rules because
 * that is enough to show a meter part-filled and a list part-ticked.
 */
const RULES: readonly PasswordRule[] = [
  { kind: "length", length: 12 },
  { kind: "digit" },
  { kind: "uppercase" },
  { kind: "symbol" },
];

/** Long enough and numbered, with no capital and no symbol: two of four. */
const FILLED = "correcthorse9";

/** Far more than the box can draw, and still weak — length is one rule of four. */
const OVERFLOWING = "correcthorsebatterystaple".repeat(3);

function PasswordInputCell({
  state,
  variant,
  t,
}: {
  state: CatalogState;
  variant: Record<string, string>;
  t: (key: string) => string;
}) {
  const [value, setValue] = React.useState(
    is(state, "filled", "invalid", "required")
      ? FILLED
      : is(state, "overflow")
        ? OVERFLOWING
        : // `disabled` and `read-only` stay empty, the way the `Input` entry
          // leaves them: given a value they are a filled field wearing an
          // attribute, and the field's own mark is then the only difference
          // between three cells.
          "",
  );

  return (
    <FormField label={t("password-label")} {...asField(state, t)}>
      <PasswordInput
        value={value}
        onChange={(event) => setValue(event.target.value)}
        rules={variant.readout === "policy" ? RULES : undefined}
        defaultRevealed={variant.reveal === "revealed"}
        autoComplete="new-password"
        placeholder={t("placeholder")}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
      />
    </FormField>
  );
}

export const passwordInputCell: CatalogRenderer = ({ state, variant, t }) => (
  <PasswordInputCell state={state} variant={variant} t={t} />
);
