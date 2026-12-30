"use client";
import { formatList } from "@/lib/format";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { RecordHistory, type AuditLog } from "../audit/RecordHistory";
import { everyCapability, nameIn, read, type Grantable, type Role } from "./capabilities";

const listOf = (log: AuditLog, key: string): string[] => {
  const value = (log.metadata as Record<string, unknown> | null | undefined)?.[key];
  return Array.isArray(value) ? value.filter((one) => typeof one === "string") : [];
};

/** Who changed the role, and which capabilities each change gave or took away. */
export function RoleHistory({ record: { id } }: { record: Role }) {
  const { locale, words } = usePage().reading;
  const { record: vocabulary = [] } = useRecord<readonly Grantable[]>(everyCapability);
  const named = (capabilities: string[]) =>
    formatList(
      capabilities.map((one) => {
        const { key, scope } = read(one);
        return `${nameIn(vocabulary, key)} (${words(`scope.${scope}`)})`;
      }),
      { locale },
    );
  return (
    <RecordHistory
      targetType="role"
      targetId={id}
      detail={(log) => {
        const granted = listOf(log, "granted");
        const revoked = listOf(log, "revoked");
        return (
          [
            granted.length > 0 && words("granted", { list: named(granted) }),
            revoked.length > 0 && words("revoked", { list: named(revoked) }),
          ]
            .filter(Boolean)
            .join(" · ") || null
        );
      }}
    />
  );
}
