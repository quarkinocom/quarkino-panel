"use client";
import { listMedia } from "@/lib/api/generated/quarkino-operations";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { library } from "./media";

/** What the library says of itself, for whoever may read it. */
export function useLibrary() {
  const { offered } = usePage();
  return useRecord(offered(listMedia) ? library : undefined).record;
}
