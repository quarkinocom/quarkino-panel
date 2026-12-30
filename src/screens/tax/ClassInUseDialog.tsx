"use client";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { updateTaxClass } from "@/lib/api/generated/quarkino-operations";
import type { Row } from "@/lib/api/shapes";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";
import { RefusalDialog } from "@/lib/pages/RefusalDialog";

import { className } from "./rates";
import { usesOf } from "./uses";

/** A class still in use: the server's sentence, a line for each use, and the way to retire it instead. */
export function ClassInUseDialog({ record, onClose }: CustomDialogProps) {
  const { error, record: own } = record as Refusal<Row<"listTaxClasses", "classes">>;
  const { config, offered, reading, tools } = usePage();
  const { words } = reading;
  const uses = usesOf(error);
  return (
    <RefusalDialog
      dialog={config.dialogs.classInUse!}
      error={error}
      onClose={onClose}
      action={
        own.isActive &&
        !own.isDefault &&
        offered(updateTaxClass) && (
          <Button
            type="button"
            onClick={() => tools.open("retireClass", own, className(own.key, own.name, reading))}
          >
            {words("retire-instead")}
          </Button>
        )
      }
    >
      {uses.length > 0 && (
        <ItemGroup separated aria-label={words("where-used")}>
          {uses.map(({ use, count, operation, href }) => (
            <Item key={use} className="flex-wrap">
              <ItemContent className="min-w-40">
                <ItemTitle>{words(`use.${use}`, { count })}</ItemTitle>
                <ItemDescription>{words(`use.${use}-how`)}</ItemDescription>
              </ItemContent>
              {offered(operation) && (
                <ItemActions>
                  <Button asChild size="sm" variant="outline">
                    <Link
                      href={href}
                      aria-label={`${words("open")}: ${words(`use.${use}`, { count })}`}
                    >
                      {words("open")}
                    </Link>
                  </Button>
                </ItemActions>
              )}
            </Item>
          ))}
        </ItemGroup>
      )}
    </RefusalDialog>
  );
}
