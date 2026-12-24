"use client";
import { Check } from "lucide-react";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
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
import { getRole } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { read, type Role } from "./capabilities";
import { CapabilityName } from "./CapabilityName";

const REACHES = ["own", "org", "all"] as const;

/** What the role may do, and how far. What it may not is the editor's to show. */
export function RoleCapabilities() {
  const { reading, t } = usePage();
  const { words } = reading;
  const { record: role } = useRecord<Role>({
    operation: getRole,
    pick: (answer: Answer<"getRole">) => answer.role,
  });
  if (!role) return null;
  const label = t("views.detail.tabs.capabilities.main.what-and-how-far.title");

  return (
    <div className="flex flex-col gap-4">
      {role.isSystem && (
        <Alert variant="warning" title={words("system-title")} message={words("system-body")} />
      )}
      {role.capabilities.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{words("no-capabilities")}</p>
      ) : (
        <TableScroll label={label} pinFirstColumn framed>
          <Table>
            <TableCaption visuallyHidden>{label}</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>{words("capability")}</TableHead>
                {REACHES.map((scope) => (
                  <TableHead key={scope}>{words(`scope.${scope}`)}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {role.capabilities.map((capability) => {
                const { key, scope } = read(capability);
                return (
                  <TableRow key={capability}>
                    <TableHead scope="row">
                      <CapabilityName capability={key} reading={reading} />
                    </TableHead>
                    {REACHES.map((one) => (
                      <TableCell key={one}>
                        {one === scope ? (
                          <>
                            <Check aria-hidden className="text-primary size-4" />
                            <span className="sr-only">{words(`scope.${one}`)}</span>
                          </>
                        ) : (
                          <span aria-hidden>—</span>
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableScroll>
      )}
    </div>
  );
}
