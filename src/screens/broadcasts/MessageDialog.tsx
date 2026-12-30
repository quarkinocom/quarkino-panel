"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { MessagePreview } from "@/components/ui/message-preview";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { SkeletonText } from "@/components/ui/skeleton";
import { getBroadcastMessage } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { localesOf, refusalText, type Listed } from "./broadcasts";

type Message = Answer<"getBroadcastMessage">["message"];

function Shown({ message }: { message: Message }) {
  const { words } = usePage().reading;
  const { channelKind, subject, text, html, buttons, assetId } = message;
  const lines = (text ?? "").split(/\r?\n/).filter(Boolean);
  return (
    <div className="flex flex-col gap-4">
      {html ? (
        <Card>
          {subject && (
            <CardHeader>
              <CardTitle>
                <bdi>{subject}</bdi>
              </CardTitle>
            </CardHeader>
          )}
          <CardContent>
            {/* Its own document with every right taken away: no script, no form, no way out. */}
            <iframe
              title={words("message-frame")}
              sandbox=""
              srcDoc={html}
              className="border-border rounded-control h-96 w-full border bg-white"
            />
          </CardContent>
        </Card>
      ) : (
        <MessagePreview
          device={channelKind === "email" ? "mail" : channelKind === "push" ? "push" : "sms"}
          title={subject ?? undefined}
          lines={lines}
        />
      )}
      {buttons.length > 0 && (
        <Chips chips={buttons.map((one) => ({ label: one.text, tone: "neutral" }))} />
      )}
      {assetId && <p className="text-theme-xs text-foreground-muted">{words("message-file")}</p>}
    </div>
  );
}

/** The message as a recipient would be handed it, a language at a time. Nothing is sent. */
export function MessageDialog({ record, onClose }: CustomDialogProps) {
  const broadcast = record as Listed;
  const { config, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const { words, locale } = reading;
  // Until one is picked core is asked for none, and answers the default's.
  const [picked, setPicked] = React.useState<string | null>(null);
  const source = React.useMemo<RecordSource<Message>>(
    () => ({
      operation: getBroadcastMessage,
      params: () => ({ id: broadcast.id }),
      ...(picked ? { query: () => ({ locale: picked }) } : {}),
      pick: (answer: Answer<"getBroadcastMessage">) => answer.message,
    }),
    [broadcast.id, picked],
  );
  const { record: message, error, refetch } = useRecord(source);
  const written = localesOf(broadcast);
  const names = new Intl.DisplayNames([locale], { type: "language" });
  const refusal = message?.refusal;

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.message!} values={{ name: broadcast.title }} />
      <ModalBody scroll className="flex flex-col gap-4">
        <Note tone="info">{words("message-note")}</Note>
        {written.length > 1 && (
          <FormField label={t("dialogs.message.fields.locale.label")}>
            <NativeSelect
              value={picked ?? message?.locale ?? ""}
              onChange={(event) => setPicked(event.target.value)}
            >
              {written.map((code) => (
                <option key={code} value={code}>
                  {names.of(code) ?? code}
                </option>
              ))}
            </NativeSelect>
          </FormField>
        )}
        {error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : !message ? (
          <SkeletonText lines={4} />
        ) : refusal ? (
          <Note tone="danger">
            <strong className="mb-1 block">{words("message-refused")}</strong>
            {refusalText(refusal, words) ?? <bdi dir="ltr">{refusal}</bdi>}
          </Note>
        ) : (
          <Shown message={message} />
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
