"use client";
import { useTranslations } from "next-intl";

import { Card, CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { formatList } from "@/lib/format";
import type { CellValue } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import { blocksOf } from "@/lib/pages/schema";
import { currentOf } from "@/lib/workspace/resolve";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";

import { fullName, roleNames, type Account } from "./account";

/**
 * Who is signed in, as the account and the panel know it. The organisation is
 * the one the panel is working in, which the account itself does not name; a
 * panel in none leaves the row out rather than say it is not set.
 */
export function YouBlock({ record }: { record: Account }) {
  const { config, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const workspace = currentOf(useWorkspace().state);
  const { words, locale } = reading;

  const values: Readonly<Record<string, CellValue>> = {
    name: fullName(record),
    "sign-in-email": record.email,
    roles: record.roles?.length
      ? formatList(roleNames(record, reading), { locale })
      : words("no-roles"),
    "acting-organisation": workspace?.name,
  };
  /** Rows that say something only where the panel knows it. */
  const known = (id: string) => id !== "acting-organisation" || workspace !== null;

  const view = config.views.account!;
  const block = blocksOf(view).find((one) => one.id === "you");
  const rows = block?.type === "fields" ? block.rows.filter((row) => known(row.id)) : [];
  return (
    <Card>
      <CardContent>
        <FactList
          layout="aligned"
          items={rows.map((row) => {
            const value = values[row.id];
            const missing = value === null || value === undefined || value === "";
            return {
              id: row.id,
              label: t(row.label),
              value: missing ? undefined : <Cell kind={row.kind} value={value} />,
              missingReason: tPages("not-set"),
            };
          })}
        />
      </CardContent>
    </Card>
  );
}
