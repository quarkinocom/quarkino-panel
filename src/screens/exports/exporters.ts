"use client";
import { listExporters } from "@/lib/api/generated/quarkino-operations";
import { useDetail } from "@/lib/api/react/hooks";
import type { Answer } from "@/lib/api/shapes";
import { resourceOf } from "@/lib/pages/PageProvider";

import { config } from "./config";
import type { Exporter } from "./export-fields";

const NONE: readonly Exporter[] = [];

/** Every list that can be exported, with what its columns and filters are called. */
export function useExporters(enabled = true): readonly Exporter[] {
  const read = useDetail<Answer<"listExporters">>(
    resourceOf(config, listExporters),
    listExporters.path,
    listExporters.path,
    { enabled },
  );
  return read.data?.exporters ?? NONE;
}
