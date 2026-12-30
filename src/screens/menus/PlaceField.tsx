"use client";
import * as React from "react";

import { Input } from "@/components/ui/input";
import { registerField, type FieldControlProps } from "@/lib/forms/registry";
import type { FieldChoice } from "@/lib/pages/binding";

/** A name typed by hand, with the names the other menus use offered while typing. */
function PlaceField({ field, value, onChange, onBlur, disabled }: FieldControlProps<string>) {
  const list = React.useId();
  const { options = [] } = (field.config ?? {}) as { options?: readonly FieldChoice[] };
  return (
    <>
      <Input
        dir="ltr"
        list={list}
        autoComplete="off"
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        disabled={disabled}
        readOnly={field.readOnly}
      />
      <datalist id={list}>
        {options.map((one) => (
          <option key={one.value} value={one.value} />
        ))}
      </datalist>
    </>
  );
}

export const registerPlaceField = () =>
  registerField<string>(
    "MENU_PLACE",
    {
      control: PlaceField,
      empty: () => "",
      parse: (raw) => (typeof raw === "string" ? raw : ""),
    },
    { replace: true },
  );
