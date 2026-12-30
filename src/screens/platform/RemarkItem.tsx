"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Item, ItemActions, ItemContent } from "@/components/ui/item";
import { RelativeTime } from "@/components/ui/relative-time";
import { StatusChip } from "@/components/ui/status-chip";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  deleteRemark,
  getRemarkThread,
  updateRemark,
} from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { useSession } from "@/lib/api/react/SessionProvider";
import { usePage } from "@/lib/pages/PageProvider";

import type { Remark } from "./records";

/** One internal remark. Only its author may change it or take it away; anybody may pin it. */
export function RemarkItem({ remark, withThread }: { remark: Remark; withThread?: boolean }) {
  const { offered, perform, reading, tools } = usePage();
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const { words } = reading;
  const { session } = useSession();
  const mine = session?.id === remark.authorId;
  const { author } = remark;
  const pin = async () => {
    setBusy(true);
    try {
      await perform(updateRemark, {
        params: { id: remark.id },
        body: { isPinned: !remark.isPinned } satisfies Body<"updateRemark">,
      });
      toast({
        title: words(remark.isPinned ? "remark-unpinned" : "remark-pinned"),
        variant: "success",
      });
    } catch (failure) {
      if (!isAppError(failure)) throw failure;
      toast({ title: failure.message, variant: "error" });
    } finally {
      setBusy(false);
    }
  };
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
        {offered(updateRemark) && (
          <Button type="button" size="sm" variant="ghost" loading={busy} onClick={() => void pin()}>
            {words(remark.isPinned ? "unpin" : "pin")}
          </Button>
        )}
        {mine && offered(updateRemark) && act("editRemark", "edit")}
        {mine && offered(deleteRemark) && act("deleteRemark", "delete")}
      </ItemActions>
    </Item>
  );
}
