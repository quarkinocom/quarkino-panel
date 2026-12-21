"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { ItemGroup } from "@/components/ui/item";
import { Sheet, SheetBody, SheetContent } from "@/components/ui/sheet";
import { SkeletonText } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { createRemark, getRemarkThread } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import type { Remark } from "./records";
import { RemarkItem } from "./RemarkItem";

/** Everything said under one remark, and a place to answer it. */
export function ThreadDialog({ record, onClose }: CustomDialogProps) {
  const remark = record as Remark;
  const { offered, perform, reading, t } = usePage();
  const { words } = reading;
  const toast = useToast();
  const [body, setBody] = React.useState("");
  const [failed, setFailed] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);
  const {
    record: thread,
    error,
    refetch,
  } = useRecord<readonly Remark[]>({
    operation: getRemarkThread,
    params: () => ({ id: remark.id }),
    pick: ({ remarks }: Answer<"getRemarkThread">) => remarks,
  });

  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setFailed(undefined);
    try {
      await perform(createRemark, {
        params: { targetType: remark.targetType, targetId: remark.targetId },
        body: { body: body.trim(), parentId: remark.id },
      });
      setBody("");
      toast({ title: words("reply-sent"), variant: "success" });
    } catch (failure) {
      if (!isAppError(failure)) throw failure;
      setFailed(failure.fields?.body ?? failure.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent side="end" title={t("dialogs.thread.title")} closeLabel={words("close")}>
        <SheetBody scroll className="flex flex-col gap-5">
          {thread ? (
            <ItemGroup separated>
              {thread.map((one) => (
                <RemarkItem key={one.id} remark={one} />
              ))}
            </ItemGroup>
          ) : error ? (
            <ReadFailure error={error} onRetry={() => void refetch()} />
          ) : (
            <SkeletonText lines={5} />
          )}
          {thread && offered(createRemark) && (
            <form onSubmit={(event) => void send(event)} className="flex flex-col gap-3">
              <FormField label={words("reply")} error={failed} required>
                <Textarea value={body} onChange={(event) => setBody(event.target.value)} />
              </FormField>
              <div className="flex justify-end">
                <Button type="submit" loading={busy} disabled={body.trim() === ""}>
                  {words("send-reply")}
                </Button>
              </div>
            </form>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
