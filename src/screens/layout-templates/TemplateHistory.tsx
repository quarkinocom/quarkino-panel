"use client";
import { formatList } from "@/lib/format";
import { usePage } from "@/lib/pages/PageProvider";

import { RecordHistory, type AuditLog } from "../audit/RecordHistory";
import type { Template } from "./layout-templates";

/** The core has one name for every change, and says which it was beside it. */
const DONE = ["create", "capture", "update", "delete"];
const NAMED = ["name", "key", "description", "contentTypeId", "rows"];

const kept = (log: AuditLog) => (log.metadata ?? {}) as { operation?: unknown; fields?: unknown };

/** Who made the template, from what, and what each change touched. */
export function TemplateHistory({ record: { id } }: { record: Template }) {
  const { locale, words } = usePage().reading;
  return (
    <RecordHistory
      targetType="layout_template"
      targetId={id}
      title={(log, name) => {
        const { operation } = kept(log);
        const what =
          typeof operation === "string" && DONE.includes(operation)
            ? words(`did-${operation}`)
            : (log.actionLabel ?? log.action);
        return words("history-by", { name, what });
      }}
      detail={(log) => {
        const { fields } = kept(log);
        if (!Array.isArray(fields) || fields.length === 0) return null;
        return formatList(
          fields.map((one) => (NAMED.includes(String(one)) ? words(`field-${one}`) : String(one))),
          { locale },
        );
      }}
    />
  );
}
