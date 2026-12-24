"use client";
import { useTranslations } from "next-intl";

import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { getMyAccountSecurity } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatList } from "@/lib/format";
import type { CellValue } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { blocksOf } from "@/lib/pages/schema";
import { currentOf } from "@/lib/workspace/resolve";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";
import { BlockCard } from "@/lib/pages/block-card";

import { fullName, roleNames, type Account } from "./account";

/**
 * Who is signed in, as the account and the panel know it. The organisation is
 * the one the panel is working in, which the account itself does not name; a
 * panel in none leaves the row out rather than say it is not set. Whether there
 * is a password is read on its own, and the row waits for it.
 */
export function YouBlock({ record }: { record: Account }) {
  const { config, offered, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const workspace = currentOf(useWorkspace().state);
  const security = useRecord<Answer<"getMyAccountSecurity">>(
    offered(getMyAccountSecurity) ? { operation: getMyAccountSecurity } : undefined,
  );
  const password = security.record?.hasPassword;
  const { words, locale } = reading;

  const values: Readonly<Record<string, CellValue>> = {
    name: fullName(record),
    "sign-in-email": record.email,
    roles: record.roles?.length
      ? formatList(roleNames(record, reading), { locale })
      : words("no-roles"),
    "acting-organisation": workspace?.name,
    password: password === undefined ? null : words(password ? "password.set" : "password.not-set"),
  };
  /** Rows that say something only where the panel knows it. */
  const known = (id: string) =>
    (id !== "acting-organisation" || workspace !== null) &&
    (id !== "password" || password !== undefined);

  const view = config.views.account!;
  const block = blocksOf(view).find((one) => one.id === "you");
  const rows = block?.type === "fields" ? block.rows.filter((row) => known(row.id)) : [];
  return (
    <BlockCard>
      <CardContent>
        <FactList
          layout="aligned"
          items={rows.map((row) => {
            const value = values[row.id];
            const missing = value === null || value === undefined || value === "";
            return {
              id: row.id,
              label: t(row.label),
              // An address is one long word: on a phone it breaks where it
              // must rather than pushing the page sideways.
              value: missing ? undefined : (
                <span className="block max-w-full min-w-0 wrap-anywhere">
                  <Cell kind={row.kind} value={value} />
                </span>
              ),
              missingReason: tPages("not-set"),
            };
          })}
        />
      </CardContent>
    </BlockCard>
  );
}
