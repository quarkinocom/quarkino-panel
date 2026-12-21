"use client";
import { Alert } from "@/components/ui/alert";
import { listSensitiveActions } from "@/lib/api/generated/quarkino-operations";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import type { Policies } from "./security";

/** Said wherever a count is shown, because it changes what every one of them means. */
export function CountersDegraded() {
  const { words } = usePage().reading;
  const { record } = useRecord<Policies>({ operation: listSensitiveActions });
  if (!record?.countersDegraded) return null;
  return (
    <Alert variant="danger" title={words("degraded-title")} message={words("degraded-body")} />
  );
}
