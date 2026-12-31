"use client";
import { listAutomationProviders } from "@/lib/api/generated/quarkino-operations";
import { useDetail } from "@/lib/api/react/hooks";
import type { Answer } from "@/lib/api/shapes";
import { resourceOf } from "@/lib/pages/PageProvider";
import type { PageConfig } from "@/lib/pages/schema";

import type { AdaptersRead } from "./vendors";

/** What a vendor may be connected with. The page's own read of the vendors has it, so it is one answer. */
export function useAdapters(config: PageConfig, enabled: boolean): AdaptersRead {
  const read = useDetail<Answer<"listAutomationProviders">>(
    resourceOf(config, listAutomationProviders),
    listAutomationProviders.path,
    listAutomationProviders.path,
    { enabled },
  );
  return {
    adapters: read.data?.adapters,
    currency: read.data?.usageCurrency,
    loading: enabled && read.isPending && !read.isError,
    failed: read.isError,
  };
}
