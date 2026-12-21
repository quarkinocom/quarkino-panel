import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { KeyValueInput, type KeyValuePair } from "@/components/ui/key-value-input";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/** Header names are Latin identifiers, so keys and these values are data. */
const FILLED: KeyValuePair[] = [
  { key: "x-request-id", value: "req_8f2c41ab" },
  { key: "cache-control", value: "no-store" },
];
const OVERFLOWING: KeyValuePair[] = [
  {
    key: "x-a-header-name-that-is-far-longer-than-the-column-it-is-drawn-in",
    value: "a value just as long, so the row has to scroll or wrap rather than break the page",
  },
];

function KeyValueInputCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const [value, setValue] = React.useState<KeyValuePair[]>(
    is(state, "empty")
      ? []
      : is(state, "overflow")
        ? OVERFLOWING
        : is(state, "filled", "invalid", "required", "read-only", "disabled")
          ? FILLED
          : [{ key: "", value: "" }],
  );

  return (
    <FormField label={t("kv-label")} {...asField(state, t)}>
      <KeyValueInput
        value={value}
        onChange={setValue}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
        invalid={is(state, "invalid")}
      />
    </FormField>
  );
}

export const keyValueInputCell: CatalogRenderer = ({ state, t }) => (
  <KeyValueInputCell state={state} t={t} />
);
