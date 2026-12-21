import type { StatusTone } from "@/components/ui/status-chip";
import { listPrivacyRequests } from "@/lib/api/generated/quarkino-operations";
import type { ColumnBindings, RowSource } from "@/lib/pages/binding";
import type { PageColumn } from "@/lib/pages/schema";

import type { PrivacyRequest } from "./users";

const TONES: Record<PrivacyRequest["status"], StatusTone> = {
  PENDING: "warning",
  BUILDING: "info",
  READY: "success",
  FAILED: "danger",
  EXPIRED: "neutral",
  DISCHARGED: "success",
};

export const REQUESTS: RowSource<PrivacyRequest> = {
  operation: listPrivacyRequests,
  rowId: ({ id }) => id,
  rowName: ({ subject }, { words }) => subject ?? words("erased-person"),
};

export const COLUMNS: readonly PageColumn[] = [
  { id: "who", label: "words.privacy-who", kind: "person" },
  { id: "kind", label: "words.privacy-kind", kind: "chip" },
  { id: "status", label: "words.privacy-status", kind: "chip" },
  { id: "asked", label: "words.privacy-asked", kind: "date" },
  { id: "due", label: "words.privacy-due", kind: "date" },
];

export const CELLS: ColumnBindings<PrivacyRequest> = {
  who: { value: ({ subject }, { words }) => subject ?? words("erased-person") },
  kind: {
    value: ({ kind }, { words }) => ({
      label: words(`kind.${kind}`),
      tone: kind === "export" ? "info" : "warning",
    }),
  },
  status: {
    value: ({ status, overdue }, { words }) => [
      { label: words(`request.${status}`), tone: TONES[status] },
      ...(overdue ? [{ label: words("overdue"), tone: "danger" as const }] : []),
    ],
  },
  asked: { value: ({ requestedAt }) => requestedAt },
  due: { value: ({ dueAt }) => dueAt },
};
