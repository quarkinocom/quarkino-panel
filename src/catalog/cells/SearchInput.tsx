"use client";

import * as React from "react";

import { SearchInput } from "@/components/ui/search-input";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

function SearchCell({ state, variant, t }: RenderArgs) {
  const [value, setValue] = React.useState(
    is(state, "filled", "loading") ? t("search-sample") : "",
  );
  return (
    <SearchInput
      value={value}
      onValueChange={setValue}
      onSearch={() => {}}
      loading={is(state, "loading")}
      disabled={is(state, "disabled")}
      // The catalogue binds it once per cell, and the first cell to hear the
      // key takes it — which is what a page with one search box would do.
      shortcut={variant.shortcut === "key" ? "/" : undefined}
      placeholder={t("search-hint")}
      aria-label={t("input-search")}
      className="w-full"
    />
  );
}

export const searchInputCell: CatalogRenderer = (args) => <SearchCell {...args} />;
