"use client";
import * as React from "react";

import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { usePage } from "@/lib/pages/PageProvider";

import type { Schedule } from "./reports";

/** Who gets a file of their own, as the server names them. */
export function Recipients({ record }: { record: Schedule }) {
  const { words } = usePage().reading;
  return (
    <div className="flex flex-col gap-3">
      <ItemGroup separated>
        {(record.recipients ?? []).map(({ userId, email }) => (
          <Item key={userId}>
            <ItemContent>
              <ItemTitle className="wrap-anywhere">
                <bdi>{email ?? userId}</bdi>
              </ItemTitle>
              {userId === record.createdById && (
                <ItemDescription>{words("creator")}</ItemDescription>
              )}
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
      <p className="text-theme-sm text-foreground-muted">{words("recipients-note")}</p>
    </div>
  );
}
