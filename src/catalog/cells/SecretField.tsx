"use client";

import * as React from "react";

import { FormField } from "@/components/ui/form-field";
import { SecretField } from "@/components/ui/secret-field";
import type { CatalogState } from "@/catalog/types";
import { asField, is, type CatalogRenderer } from "../cell-kit";

function SecretFieldCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  // Typed rather than stored: what is stored is never in the page, so the only
  // value a cell can show is a replacement somebody typed.
  const [value, setValue] = React.useState<string | undefined>(
    is(state, "filled", "invalid", "required")
      ? "a-new-value"
      : is(state, "overflow")
        ? "a-replacement-long-enough-to-scroll-inside-the-box-".repeat(3)
        : undefined,
  );
  return (
    <FormField label={t("secret-label")} {...asField(state, t)}>
      <SecretField
        stored={!is(state, "empty")}
        value={value}
        onChange={setValue}
        disabled={is(state, "disabled")}
      />
    </FormField>
  );
}

export const secretFieldCell: CatalogRenderer = ({ state, t }) => (
  <SecretFieldCell state={state} t={t} />
);
