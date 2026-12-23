"use client";
import Link from "next/link";
import * as React from "react";

import { Heading } from "@/components/ui/heading-level";
import { SkeletonText } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { listGrantableCapabilities, listRoles } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import type { Answer } from "@/lib/api/shapes";
import type { RowSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { useRows } from "@/lib/pages/PageTable";

import { scopesOf, type Grantable, type Role } from "./capabilities";
import { CapabilityName } from "./CapabilityName";
import { roleName } from "./system-roles";

const ROLES: RowSource<Role> = {
  operation: listRoles,
  rowId: ({ id }) => id,
  rowName: ({ name }) => name,
};
/** The most one page of roles holds. An instance with more is told so. */
const EVERY = emptyListQuery(100);

/** Every capability against every role, and what may be given here at all. */
export function CompareRoles() {
  const { reading, viewHref } = usePage();
  const { words } = reading;
  const asked = useRows(ROLES as RowSource<unknown>, EVERY);
  const vocabulary = useRecord<Grantable[]>({
    operation: listGrantableCapabilities,
    pick: (answer: Answer<"listGrantableCapabilities">) => answer.capabilities,
  });

  const failed = asked.result ? vocabulary : asked;
  if (!asked.result || !vocabulary.record) {
    return failed.error ? (
      <ReadFailure error={failed.error} onRetry={() => void failed.refetch()} />
    ) : (
      <SkeletonText lines={8} />
    );
  }
  const roles = (asked.result.items as Role[]).map((role) => ({
    ...role,
    scopes: scopesOf(role.capabilities),
  }));
  const { total } = asked.result;

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <Heading className="text-foreground text-lg font-semibold">
          {words("compare-title")}
        </Heading>
        {total > roles.length && (
          <p className="text-theme-sm text-foreground-muted">
            {words("more-roles", { shown: roles.length, total })}
          </p>
        )}
        <TableScroll label={words("compare-title")} pinFirstColumn>
          <Table>
            <TableCaption visuallyHidden>{words("compare-title")}</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>{words("capability")}</TableHead>
                {roles.map((role) => (
                  <TableHead key={role.id}>
                    <span className="flex flex-col items-start gap-1">
                      <Link
                        href={viewHref("detail", { id: role.id })}
                        className="text-foreground hover:text-primary underline-offset-4 hover:underline"
                      >
                        <bdi>{roleName(role, words)}</bdi>
                      </Link>
                      {role.isSystem && (
                        <Chips chips={[{ label: words("system"), tone: "neutral" }]} />
                      )}
                    </span>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {vocabulary.record.map(({ key }) => (
                <TableRow key={key}>
                  <TableHead scope="row">
                    <CapabilityName capability={key} reading={reading} />
                  </TableHead>
                  {roles.map((role) => (
                    <TableCell key={role.id}>
                      {words(`scope.${role.scopes.get(key) ?? "none"}`)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      </section>

      <section className="flex flex-col gap-3">
        <Heading className="text-foreground text-lg font-semibold">
          {words("offered-title")}
        </Heading>
        <TableScroll label={words("offered-title")} pinFirstColumn>
          <Table>
            <TableCaption visuallyHidden>{words("offered-title")}</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>{words("capability")}</TableHead>
                <TableHead>{words("from")}</TableHead>
                <TableHead>{words("default-in")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vocabulary.record.map(({ key, owner, grantedTo, developerOnly }) => (
                <TableRow key={key}>
                  <TableHead scope="row">
                    <CapabilityName capability={key} reading={reading} />
                  </TableHead>
                  <TableCell>
                    <Chips
                      chips={[
                        owner === "kernel"
                          ? { label: words("from-core"), tone: "neutral" }
                          : { label: owner, tone: "info" },
                        ...(developerOnly
                          ? [{ label: words("install-only"), tone: "warning" as const }]
                          : []),
                      ]}
                    />
                  </TableCell>
                  <TableCell>
                    {grantedTo.length === 0 ? (
                      words("nowhere")
                    ) : (
                      <Chips
                        chips={grantedTo.map((label) => ({ label, tone: "neutral" as const }))}
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      </section>
    </div>
  );
}
