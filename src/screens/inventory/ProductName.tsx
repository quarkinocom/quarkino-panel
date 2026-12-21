"use client";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { getEntry } from "@/lib/api/generated/quarkino-operations";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { productTitle } from "./stock";

/** The product this page is about, for whoever may read entries. */
export function useProductTitle(): string | undefined {
  const { offered, params } = usePage();
  const { entryId } = params;
  const { record } = useRecord(entryId && offered(getEntry) ? productTitle(entryId) : undefined);
  return record;
}

/** Whose units these are. The answer about the units does not name their product. */
export function ProductName() {
  const { reading, t } = usePage();
  const title = useProductTitle();
  const at = "views.units.tabs.variants.side.stock-belongs-to-the-product";
  return (
    <Alert
      variant="info"
      title={title ? reading.words("product", { name: title }) : t(`${at}.title`)}
      message={t(`${at}.body`)}
    />
  );
}
