"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import { detachOrderDraftCoupon } from "@/lib/api/generated/quarkino-operations";
import { usePage } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import { RemoveCodeDialog } from "./draft-confirms";
import type { Order } from "./orders";

/** The code on a draft: an order's read has the one. */
export function DraftCodes({ record: draft }: { record: Order }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const [removing, setRemoving] = React.useState<Order | null>(null);
  const { couponCode } = draft;
  return (
    <BlockCard>
      <CardContent>
        {couponCode ? (
          <ItemGroup separated>
            <Item>
              <ItemContent>
                <ItemTitle>
                  <bdi>{couponCode}</bdi>
                </ItemTitle>
              </ItemContent>
              {offered(detachOrderDraftCoupon) && (
                <ItemActions>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setRemoving(draft)}
                  >
                    {words("remove-code")}
                  </Button>
                </ItemActions>
              )}
            </Item>
          </ItemGroup>
        ) : (
          <p className="text-theme-sm text-foreground-muted">{words("no-code")}</p>
        )}
      </CardContent>
      {removing?.couponCode && (
        <RemoveCodeDialog
          draft={removing}
          code={removing.couponCode}
          onClose={() => setRemoving(null)}
        />
      )}
    </BlockCard>
  );
}
