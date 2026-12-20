import { Search, X } from "lucide-react";
import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input, type InputAdornment } from "@/components/ui/input";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/**
 * One field per adornment kind. The label and the value follow the
 * kind, because a unit on a name field or a magnifier on a size field would
 * be a demonstration of nothing.
 */
function InputCell({
  state,
  variant,
  t,
}: {
  state: CatalogState;
  variant: Record<string, string>;
  t: (key: string) => string;
}) {
  const kind = variant.adornment ?? "none";
  const filled = kind === "text" ? "250" : "Ada Lovelace";
  const long = kind === "text" ? "9".repeat(80) : "A".repeat(80);
  const [value, setValue] = React.useState(
    is(state, "filled") ? filled : is(state, "overflow") ? long : "",
  );

  const label = { none: "name", icon: "input-search", text: "input-size", action: "name" }[kind];
  const adornment: { start?: InputAdornment; end?: InputAdornment } =
    kind === "icon"
      ? { start: { icon: <Search /> } }
      : kind === "text"
        ? { end: { text: t("input-unit") } }
        : // A control that exists only to change the value is absent from a
          // read-only field, not disabled (`schema-forms`).
          kind === "action" && !is(state, "read-only")
          ? {
              end: {
                action: (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("input-clear")}
                    disabled={is(state, "disabled")}
                    onClick={() => setValue("")}
                  >
                    <X aria-hidden="true" />
                  </Button>
                ),
              },
            }
          : {};

  return (
    <FormField label={t(label ?? "name")} {...asField(state, t)}>
      <Input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={t("placeholder")}
        inputMode={kind === "text" ? "numeric" : undefined}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
        {...adornment}
      />
    </FormField>
  );
}

export const inputCell: CatalogRenderer = ({ state, variant, t }) => (
  <InputCell state={state} variant={variant} t={t} />
);
