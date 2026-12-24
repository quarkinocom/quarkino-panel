"use client";
import { listPaymentMethods } from "@/lib/api/generated/quarkino-operations";
import { useDetail } from "@/lib/api/react/hooks";
import type { Answer } from "@/lib/api/shapes";
import { resourceOf } from "@/lib/pages/PageProvider";
import type { PageConfig } from "@/lib/pages/schema";

import type { ProvidersRead } from "./gateway-field";

/**
 * The providers this instance has, with what each one's methods hold. They come
 * beside the methods, and this is the same read the form's provider choice
 * makes, so the two share one answer.
 */
export function useProviders(config: PageConfig, enabled = true): ProvidersRead {
  const read = useDetail<Answer<"listPaymentMethods">>(
    resourceOf(config, listPaymentMethods),
    listPaymentMethods.path,
    listPaymentMethods.path,
    { enabled },
  );
  return {
    providers: read.data?.providers ?? undefined,
    loading: enabled && read.isPending && !read.isError,
    failed: read.isError,
  };
}
