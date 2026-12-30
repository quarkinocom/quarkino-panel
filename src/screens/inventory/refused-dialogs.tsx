"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { getStocktake, listStock, listStocktakes } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";
import { RefusalDialog } from "@/lib/pages/RefusalDialog";

import type { StockLocation } from "./stock";

/** A location that still holds stock is not retired: the way to what it holds. */
export function LocationHoldsStockDialog({ record, onClose }: CustomDialogProps) {
  const { error, record: location } = record as Refusal<StockLocation>;
  const { config, offered, t, viewHref } = usePage();
  const dialog = config.dialogs.locationHoldsStock!;
  return (
    <RefusalDialog
      dialog={dialog}
      values={{ name: location.name }}
      error={error}
      onClose={onClose}
      action={
        offered(listStock) && (
          <Button asChild>
            <Link href={viewHref("stockAt", { id: location.id })}>{t(dialog.confirm.label)}</Link>
          </Button>
        )
      }
    />
  );
}

/** Nor is one being counted: the way to the counts. */
export function LocationCountedDialog({ record, onClose }: CustomDialogProps) {
  const { error, record: location } = record as Refusal<StockLocation>;
  const { config, offered, t, viewHref } = usePage();
  const dialog = config.dialogs.locationCounted!;
  return (
    <RefusalDialog
      dialog={dialog}
      values={{ name: location.name }}
      error={error}
      onClose={onClose}
      action={
        offered(listStocktakes) && (
          <Button asChild>
            <Link href={viewHref("stocktakes")}>{t(dialog.confirm.label)}</Link>
          </Button>
        )
      }
    />
  );
}

interface InTheWay {
  id: string;
  note?: string | null;
  openedBy?: { name: string } | null;
  location?: { name: string } | null;
}

/** Some of the units are on another open count: whose it is, and the way to that very one. */
export function StocktakeOverlapDialog({ record, onClose }: CustomDialogProps) {
  const { error } = record as Refusal<unknown>;
  const { config, offered, reading, t, viewHref } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const dialog = config.dialogs.stocktakeOverlap!;
  const count = error.details?.stocktake as InTheWay | undefined;
  return (
    <RefusalDialog
      dialog={dialog}
      error={error}
      onClose={onClose}
      action={
        count &&
        offered(getStocktake) && (
          <Button asChild>
            <Link href={viewHref("stocktake", { id: count.id })}>{t(dialog.confirm.label)}</Link>
          </Button>
        )
      }
    >
      {count && (
        <section aria-label={words("that-count")} className="flex flex-col gap-2">
          <h3 className="text-foreground font-medium">{words("that-count")}</h3>
          <FactList
            items={[
              { id: "note", label: words("count-note-label"), value: count.note?.trim() },
              {
                id: "location",
                label: words("location"),
                value: count.location?.name ?? words("every-location"),
              },
              { id: "by", label: words("opened-by-label"), value: count.openedBy?.name },
            ].map((fact) => ({ ...fact, missingReason: tPages("not-set") }))}
          />
        </section>
      )}
    </RefusalDialog>
  );
}
