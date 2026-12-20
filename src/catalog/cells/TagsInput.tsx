"use client";

import * as React from "react";

import { FormField } from "@/components/ui/form-field";
import { TagsInput } from "@/components/ui/tags-input";
import { asField, is, type CatalogRenderer, type RenderArgs } from "../cell-kit";
import { sampleTagLists } from "../fixtures";

/**
 * Stateful, so typing, a comma, a paste and Backspace do what they say: the
 * behaviour is most of what this component is, and a still shows none of it.
 * `filled` mixes scripts on purpose — the English tag in a Persian list is
 * what each chip's own direction is for.
 */
function TagsCell({ state, variant, t }: RenderArgs) {
  const initial = is(state, "overflow")
    ? sampleTagLists.many
    : is(state, "filled", "read-only", "invalid", "disabled")
      ? sampleTagLists.mixed
      : [];
  const max = variant.limit === "capped" ? 5 : undefined;
  // A value past the cap is the caller's to prevent, so the cell does not
  // hand one over: `overflow` under `capped` is a full field, not a broken one.
  const [value, setValue] = React.useState<string[]>(initial.slice(0, max));
  return (
    <FormField label={t("tags-label")} {...asField(state, t)}>
      <TagsInput
        value={value}
        onValueChange={setValue}
        max={max}
        placeholder={t("tags-placeholder")}
        disabled={is(state, "disabled")}
      />
    </FormField>
  );
}

export const tagsInputCell: CatalogRenderer = (args) => <TagsCell {...args} />;
