import * as React from "react";

import { samplePerson } from "@/catalog/fixtures";
import type { CatalogState } from "@/catalog/types";
import { RecordSwitch } from "@/components/ui/record-switch";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * The `error` cell is **wired to really fail**, and that is deliberate rather
 * than a convenience: pressing it flips the knob, waits, puts it back and
 * raises the toast, so the claim in the entry can be checked rather than
 * believed. The delay is what makes the wait visible at all — `useDelayedFlag`
 * shows nothing under 200 ms, so an instant rejection would demonstrate the
 * revert and hide the state before it.
 *
 * It is still `undemonstrated`, and the entry says why: at rest it is
 * byte-for-byte the `default` cell, because a failed write is an **event** and
 * the thing it leaves behind is a toast that portals out of the matrix.
 */
function SwitchCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const [checked, setChecked] = React.useState(is(state, "filled"));

  return (
    <RecordSwitch
      checked={checked}
      readOnly={is(state, "read-only")}
      label={t("switch-column")}
      record={samplePerson.name}
      onChange={async (next) => {
        await new Promise((resolve) => setTimeout(resolve, 600));
        if (is(state, "error")) {
          throw { code: "CONFLICT", message: t("field-error"), status: 409 };
        }
        setChecked(next);
      }}
    />
  );
}

export const recordSwitchCell: CatalogRenderer = ({ state, t }) => (
  // Keyed on the state so each cell owns its own value: the matrix renders one
  // component per cell and a shared key would carry one cell's answer into its
  // neighbour's on a re-render.
  <SwitchCell key={state} state={state} t={t} />
);
