import { Hash } from "lucide-react";
import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { MaskedInput } from "@/components/ui/masked-input";
import { asField, is, type CatalogRenderer } from "../cell-kit";

/**
 * Sixteen digits in groups of four for every cell but one.
 *
 * The template is a pattern rather than a named format on purpose: the base
 * knows what a mask is and not what anybody's numbers mean.
 */
const GROUPED = "#### #### #### ####";

/**
 * And forty hexadecimal characters for `overflow`, which is the honest version
 * of that state here.
 *
 * A field with a template cannot be overflowed by its *content* — the capacity
 * is the slot count, so the longest value it will ever hold is known before
 * anybody types. What can exceed the box is the **template**, and a component
 * whose whole job is to keep separators in fixed columns has a real answer to
 * give about what happens when those columns run out of room.
 */
const LONG = "XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX";

/** Arbitrary digits. A recognisable test number would teach the wrong thing. */
const FILLED = "9302847561038274";
const FILLED_LONG = "9a3f02b7c481d5e60fa27b3948cd15e0723fb6a1948d0c3f5e2b71a04d68c9f3";

function MaskedInputCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const long = is(state, "overflow");
  const mask = long ? LONG : GROUPED;
  const [value, setValue] = React.useState(
    long ? FILLED_LONG : is(state, "filled", "invalid", "disabled", "read-only") ? FILLED : "",
  );

  return (
    <FormField label={t("masked-label")} {...asField(state, t)}>
      <MaskedInput
        mask={mask}
        start={{ icon: <Hash className="h-4 w-4" /> }}
        value={value}
        onValueChange={setValue}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
      />
    </FormField>
  );
}

export const maskedInputCell: CatalogRenderer = ({ state, t }) => (
  <MaskedInputCell state={state} t={t} />
);
