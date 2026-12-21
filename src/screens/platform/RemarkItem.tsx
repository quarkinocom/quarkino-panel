"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Item, ItemActions, ItemContent } from "@/components/ui/item";
import { RelativeTime } from "@/components/ui/relative-time";
import { StatusChip } from "@/components/ui/status-chip";
import {
  deleteRemark,
  getRemarkThread,
  updateRemark,
} from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import { usePage } from "@/lib/pages/PageProvider";

import type { Remark } from "./records";

/** One internal remark. Only its author may change it or take it away. */
export function RemarkItem({ remark, withThread }: { remark: Remark; withThread?: boolean }) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const { session } = useSession();
  const mine = session?.id === remark.authorId;
  const { author } = remark;
  const act = (dialog: string, label: string) => (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      onClick={() => tools.open(dialog, remark, remark.body)}
    >
      {words(label)}
    </Button>
  );
  return (
    <Item className="flex-wrap">
      <ItemContent className="gap-2">
        <div className="text-theme-xs text-foreground-muted flex flex-wrap items-center gap-2">
          <bdi className="text-foreground font-medium">
            {author && !author.deleted ? author.displayName : words("someone")}
          </bdi>
          <RelativeTime value={remark.createdAt} />
          {remark.isPinned && <StatusChip tone="info">{words("pinned")}</StatusChip>}
          {remark.parentId && <StatusChip tone="neutral">{words("reply")}</StatusChip>}
        </div>
        <p
          dir="auto"
          className="text-theme-sm text-foreground leading-prose wrap-anywhere whitespace-pre-line"
        >
          {remark.body}
        </p>
      </ItemContent>
      <ItemActions className="flex-wrap">
        {withThread && offered(getRemarkThread) && act("thread", "thread")}
        {mine && offered(updateRemark) && act("editRemark", "edit")}
        {mine && offered(deleteRemark) && act("deleteRemark", "delete")}
      </ItemActions>
    </Item>
  );
}
