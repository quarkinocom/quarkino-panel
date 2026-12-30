"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/components/ui/item";
import { detachOrderDraftCoupon } from "@/lib/api/generated/quarkino-operations";
import { usePage } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import { RemoveCodeDialog } from "./draft-confirms";
import { codesOf, type Order } from "./orders";

/** Every code on a draft, each taken off by itself. */
export function DraftCodes({ record: draft }: { record: Order }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const [removing, setRemoving] = React.useState<{ draft: Order; code: string } | null>(null);
  const codes = codesOf(draft);
  return (
    <BlockCard>
      <CardContent>
        {codes.length > 0 ? (
          <ItemGroup separated>
            {codes.map((code) => (
              <Item key={code}>
                <ItemContent>
                  <ItemTitle>
                    <bdi>{code}</bdi>
                  </ItemTitle>
                </ItemContent>
                {offered(detachOrderDraftCoupon) && (
                  <ItemActions>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setRemoving({ draft, code })}
                    >
                      {words("remove-code")}
                    </Button>
                  </ItemActions>
                )}
              </Item>
            ))}
          </ItemGroup>
        ) : (
          <p className="text-theme-sm text-foreground-muted">{words("no-code")}</p>
        )}
      </CardContent>
      {removing && <RemoveCodeDialog {...removing} onClose={() => setRemoving(null)} />}
    </BlockCard>
  );
}
