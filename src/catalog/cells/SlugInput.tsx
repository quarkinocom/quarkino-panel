import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { SlugInput } from "@/components/ui/slug-input";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/** An address segment is Latin whatever the panel's language is, so these are data. */
const PREFIX = "/blog/";
const FILLED = "spring-sale";
const OVERFLOWING = "a-slug-far-longer-than-any-page-address-should-ever-be-allowed-to-grow-to";

function SlugInputCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const [value, setValue] = React.useState(
    is(state, "filled", "invalid", "required", "read-only", "disabled")
      ? FILLED
      : is(state, "overflow")
        ? OVERFLOWING
        : "",
  );

  return (
    <FormField label={t("slug-label")} {...asField(state, t)}>
      <SlugInput
        prefix={PREFIX}
        value={value}
        onChange={setValue}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
      />
    </FormField>
  );
}

export const slugInputCell: CatalogRenderer = ({ state, t }) => (
  <SlugInputCell state={state} t={t} />
);
