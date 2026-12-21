"use client";
import dynamic from "next/dynamic";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MessagePreview } from "@/components/ui/message-preview";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Chips } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

type Preview = Answer<"previewNotificationTemplate">;

/** Cleans what it draws, and only in a browser, so it is loaded there. */
const SafeHtml = dynamic(() => import("@/components/fields/RichTextView"), {
  ssr: false,
  loading: () => <Skeleton className="rounded-control h-20 w-full" />,
});

const linesOf = (text: string | undefined) => (text ?? "").split(/\r?\n/).filter(Boolean);

function Message({ preview }: { preview: Preview }) {
  const { words } = usePage().reading;
  const { shape, subject, title, text, body, html, patternRef } = preview;
  const heading = subject ?? title;
  const lines = linesOf(text ?? body);
  if (shape === "pattern") {
    return <Note tone="info">{words("by-pattern", { ref: patternRef ?? "" })}</Note>;
  }
  if (shape === "text") return <MessagePreview device="sms" lines={lines} />;
  if (shape === "push") return <MessagePreview device="push" title={heading} lines={lines} />;
  if (shape === "email" && !html) {
    return <MessagePreview device="mail" title={heading} lines={lines} />;
  }
  return (
    <Card>
      {heading && (
        <CardHeader>
          <CardTitle>
            <bdi>{heading}</bdi>
          </CardTitle>
        </CardHeader>
      )}
      <CardContent>
        {html ? (
          <SafeHtml html={html} label={words("message")} />
        ) : (
          lines.map((line, index) => (
            <p key={index} dir="auto" className="text-theme-sm text-foreground wrap-anywhere">
              {line}
            </p>
          ))
        )}
      </CardContent>
    </Card>
  );
}

/** What the server made of a text with its own sample values. Nothing is sent. */
export function PreviewDialog({ record, onClose }: CustomDialogProps) {
  const preview = record as Preview;
  const { config, reading, t } = usePage();
  const { words } = reading;
  const dialog = config.dialogs.preview!;
  const { unresolved, truncated, buttons } = preview;

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-4">
        {unresolved.length > 0 && (
          <Alert
            variant="warning"
            title={words("unresolved", { count: unresolved.length })}
            message={<bdi className="wrap-anywhere">{unresolved.join(", ")}</bdi>}
          />
        )}
        {truncated && <Note tone="warning">{words("truncated")}</Note>}
        <Message preview={preview} />
        {buttons && buttons.length > 0 && (
          <Chips chips={buttons.map(({ text }) => ({ label: text, tone: "neutral" }))} />
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
