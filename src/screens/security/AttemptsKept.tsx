"use client";
import { getSetting } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

const kept: RecordSource<Answer<"getSetting">["setting"]> = {
  operation: getSetting,
  params: () => ({ key: "security_log_retention_days" }),
  pick: ({ setting }: Answer<"getSetting">) => setting,
};

/** How long an attempt stays in the list, for whoever may read the setting that says so. */
export function AttemptsKept() {
  const { offered, reading } = usePage();
  const { record } = useRecord(offered(getSetting) ? kept : undefined);
  const days = Number(record?.value);
  if (!Number.isInteger(days) || days <= 0) return null;
  return <Note tone="info">{reading.words("kept-for", { count: days })}</Note>;
}
