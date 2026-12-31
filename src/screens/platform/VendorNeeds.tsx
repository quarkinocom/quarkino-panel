"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { StatusChip, type StatusTone } from "@/components/ui/status-chip";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  createAutomationProvider,
  listFeatures,
  updateAutomationProvider,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { BlockCard } from "@/lib/pages/block-card";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { PURPOSES, purposeName, readinessOf, type Readiness, type Vendor } from "./vendors";

const TONES: Record<Readiness["state"], StatusTone> = {
  on: "success",
  unknown: "neutral",
  none: "neutral",
  key: "warning",
  off: "warning",
  feature: "warning",
};

/** What each use of the assistant still lacks, and the one press that puts it right. */
export function VendorNeeds({ record: vendors }: { record: readonly Vendor[] }) {
  const { offered, perform, reading, tools } = usePage();
  const { words } = reading;
  const toast = useToast();
  const [busy, setBusy] = React.useState<string>();
  const mayRead = offered(listFeatures);
  const { record: on } = useRecord<ReadonlySet<string>>(
    mayRead
      ? {
          operation: listFeatures,
          pick: ({ features }: Answer<"listFeatures">) =>
            new Set(features.filter(({ enabled }) => enabled).map(({ key }) => key)),
        }
      : undefined,
  );

  const switchOn = async ({ id }: Vendor) => {
    setBusy(id);
    try {
      await perform(updateAutomationProvider, {
        params: { id },
        body: { enabled: true } satisfies Body<"updateAutomationProvider">,
      });
    } catch (failure) {
      if (!isAppError(failure)) throw failure;
      toast({ title: failure.message, variant: "error" });
    } finally {
      setBusy(undefined);
    }
  };

  const uses = PURPOSES.map((purpose) => ({ purpose, ready: readinessOf(purpose, vendors, on) }));

  return (
    <BlockCard ruled>
      <CardContent className="flex flex-col gap-4">
        <ItemGroup separated>
          {uses.map(({ purpose, ready }) => {
            const name = purposeName(purpose, reading);
            const press = (label: string, act: () => void, held = false) => (
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={`${words(label)}: ${name}`}
                loading={held}
                onClick={act}
              >
                {words(label)}
              </Button>
            );
            return (
              <Item key={purpose} className="flex-wrap">
                <ItemContent>
                  <ItemTitle>{name}</ItemTitle>
                  <ItemDescription>{words(`for.${purpose}`)}</ItemDescription>
                </ItemContent>
                <ItemActions className="flex-wrap">
                  <StatusChip tone={TONES[ready.state]}>{words(`ready.${ready.state}`)}</StatusChip>
                  {ready.state === "none" &&
                    offered(createAutomationProvider) &&
                    press("add-for", () => tools.open("vendorNew", { purpose }))}
                  {ready.state === "key" &&
                    offered(updateAutomationProvider) &&
                    press("enter-key", () =>
                      tools.open("vendorEdit", ready.vendor, ready.vendor.name),
                    )}
                  {ready.state === "off" &&
                    offered(updateAutomationProvider) &&
                    press("switch-on", () => void switchOn(ready.vendor), busy === ready.vendor.id)}
                  {ready.state === "feature" && (
                    <Button asChild size="sm" variant="outline">
                      <Link href="/system/features">{words("to-features")}</Link>
                    </Button>
                  )}
                </ItemActions>
              </Item>
            );
          })}
        </ItemGroup>
        <p className="text-theme-sm text-foreground-muted leading-prose">{words("try-each")}</p>
      </CardContent>
    </BlockCard>
  );
}
