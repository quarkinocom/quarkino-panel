"use client";
import { StatusSteps, type StatusStep } from "@/components/ui/status-steps";
import { formatDate } from "@/lib/format";
import { usePage } from "@/lib/pages/PageProvider";

import type { Claim } from "./claims";

/**
 * Where the return is: raised, received, resolved. The workflow's own states are not
 * listed by the contract, so these are the three moments the answer dates.
 */
export function StepsBlock({ record }: { record: Claim }) {
  const { reading } = usePage();
  const { locale, words } = reading;
  const day = (value: string | null | undefined) =>
    value ? formatDate(value, { locale }) : undefined;
  const steps: StatusStep[] = [
    { id: "raised", label: words("raised"), description: day(record.raisedAt) },
    { id: "received", label: words("received"), description: day(record.receivedAt) },
    {
      id: "resolved",
      label: record.resolvedAt ? (record.stateName ?? words("resolved")) : words("resolved"),
      description: day(record.resolvedAt),
    },
  ];
  const current = record.resolvedAt ? "resolved" : record.receivedAt ? "received" : "raised";
  return <StatusSteps steps={steps} current={current} label={words("steps")} />;
}
