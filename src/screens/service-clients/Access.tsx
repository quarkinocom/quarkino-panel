"use client";
import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { listServiceClients, updateServiceClient } from "@/lib/api/generated/quarkino-operations";
import { formatNumber } from "@/lib/format";
import { CARD_LINK, SectionCard } from "@/lib/pages/block-card";
import { Cell, Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import type { Detail } from "./clients";
import { availableScopes, type Scope } from "./scopes";

/** What the client may do and from where. A scope whose module is off is still held, and says so. */
export function Access({ record }: { record: Detail }) {
  const { offered, reading, tools } = usePage();
  const { locale, words } = reading;
  const { record: known } = useRecord<readonly Scope[]>({
    operation: listServiceClients,
    pick: availableScopes,
  });
  const scopes = record.scopes.map((key) => {
    const scope = known?.find((one) => one.key === key);
    if (scope) return { label: scope.label, tone: "neutral" as const };
    return known
      ? { label: words("scope-off", { key }), tone: "warning" as const }
      : { label: key, tone: "neutral" as const };
  });
  return (
    <SectionCard
      title={words("access")}
      actions={
        offered(updateServiceClient) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={CARD_LINK}
            onClick={() => tools.open("edit", record, record.name)}
          >
            {words("edit")}
          </Button>
        )
      }
    >
      <FactList
        items={[
          {
            id: "scopes",
            label: words("scopes"),
            value: scopes.length > 0 ? <Chips chips={scopes} /> : undefined,
            missingReason: words("no-scopes"),
            missingShown: words("no-scopes"),
          },
          {
            id: "ips",
            label: words("allowed-ips"),
            value:
              record.allowedIps.length > 0 ? (
                <Cell kind="code" value={record.allowedIps.join(", ")} />
              ) : undefined,
            missingReason: words("any-ip"),
            missingShown: words("any-ip"),
          },
          {
            id: "rate",
            label: words("rate"),
            value:
              record.ratePerMinute === null
                ? undefined
                : formatNumber(record.ratePerMinute, { locale }),
            missingReason: words("rate-default"),
            missingShown: words("rate-default"),
          },
          {
            id: "description",
            label: words("description"),
            value: record.description || undefined,
            missingReason: words("no-scopes"),
          },
        ]}
      />
    </SectionCard>
  );
}
