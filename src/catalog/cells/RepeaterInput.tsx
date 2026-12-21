import * as React from "react";

import type { CatalogState } from "@/catalog/types";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NumberInput } from "@/components/ui/number-input";
import { RepeaterInput, type RepeaterColumn } from "@/components/ui/repeater-input";
import { asField, is, type CatalogRenderer } from "../cell-kit";

interface Tier {
  name: string;
  from: number | null;
}

/** Tier names are data a person typed (identifiers here), so they are not in the message files. */
const FILLED: Tier[] = [
  { name: "retail", from: 1 },
  { name: "wholesale", from: 50_000 },
];
const OVERFLOWING: Tier[] = [
  {
    name: "a-tier-name-far-longer-than-its-column-so-the-row-has-to-cope-with-it",
    from: 1.23456789e50,
  },
];

function RepeaterInputCell({ state, t }: { state: CatalogState; t: (key: string) => string }) {
  const [value, setValue] = React.useState<Tier[]>(
    is(state, "empty")
      ? []
      : is(state, "overflow")
        ? OVERFLOWING
        : is(state, "filled", "invalid", "required", "read-only", "disabled")
          ? FILLED
          : [{ name: "", from: null }],
  );

  const columns: RepeaterColumn<Tier>[] = [
    {
      key: "name",
      header: t("repeater-col-name"),
      render: ({ row, label, update, disabled, readOnly, invalid }) => (
        <Input
          aria-label={label}
          value={row.name}
          disabled={disabled}
          readOnly={readOnly}
          invalid={invalid}
          onChange={(event) => update({ ...row, name: event.target.value })}
        />
      ),
    },
    {
      key: "from",
      header: t("repeater-col-qty"),
      render: ({ row, label, update, disabled, readOnly, invalid }) => (
        <NumberInput
          aria-label={label}
          controls={false}
          value={row.from}
          disabled={disabled}
          readOnly={readOnly}
          invalid={invalid}
          onChange={(from) => update({ ...row, from })}
        />
      ),
    },
  ];

  return (
    <FormField label={t("repeater-label")} {...asField(state, t)}>
      <RepeaterInput<Tier>
        value={value}
        onChange={setValue}
        columns={columns}
        createRow={() => ({ name: "", from: null })}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
        invalid={is(state, "invalid")}
      />
    </FormField>
  );
}

export const repeaterInputCell: CatalogRenderer = ({ state, t }) => (
  <RepeaterInputCell state={state} t={t} />
);
