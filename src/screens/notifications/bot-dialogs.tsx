"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isAppError, isUnanswered } from "@/lib/api/app-error";
import {
  listNotificationChannels,
  listPaymentTransactions,
  registerChatBotWebhook,
  retryChatBotUpdate,
  settleChatBotUpdate,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CellValue, CustomDialogProps } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";

import { paidOf, unsettled, updateStatus, type Update } from "./bots";

const CHANNELS = {
  operation: listNotificationChannels,
  pick: (answer: Answer<"listNotificationChannels">) =>
    answer.channels.filter(({ kind }) => kind === "chat"),
};

/** The messenger never said whether it took the change: only doing it again settles it. */
const UNANSWERED = "chat_bots.webhook.unanswered";

/**
 * Tells the messenger where to post, under a new secret. Pressed again it does
 * the same with another secret, so an attempt without an answer is finished by
 * repeating it.
 */
export function BotWebhookDialog({ onClose }: CustomDialogProps) {
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { record: channels, error } = useRecord(CHANNELS);
  const [chosen, setChosen] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);
  const [failure, setFailure] = React.useState<{ silent: boolean; message: string }>();
  const [made, setMade] = React.useState<Answer<"registerChatBotWebhook">>();
  const dialog = config.dialogs.botWebhook!;
  const channelId = chosen ?? channels?.[0]?.id;

  const register = async () => {
    setBusy(true);
    setFailure(undefined);
    try {
      setMade(
        (await perform(registerChatBotWebhook, {
          params: { channelId: channelId! },
        })) as Answer<"registerChatBotWebhook">,
      );
      toast({ title: t(dialog.toast!), variant: "success" });
    } catch (refused) {
      setFailure({
        silent: isAppError(refused) && (refused.key === UNANSWERED || isUnanswered(refused)),
        message: isAppError(refused) ? refused.message : tPages("not-saved-body"),
      });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        {error && !channels ? (
          <Alert variant="danger" title={tPages("not-saved")} message={error.message} />
        ) : !channels ? (
          <SkeletonText lines={3} />
        ) : channels.length === 0 ? (
          <Alert
            variant="info"
            title={words("bot.no-channel")}
            message={words("bot.no-channel-body")}
          />
        ) : (
          <>
            {!made && (
              <FormField label={t(dialog.fields![0]!.label)}>
                <NativeSelect
                  value={channelId}
                  disabled={busy}
                  onChange={(event) => {
                    setChosen(event.target.value);
                    setFailure(undefined);
                  }}
                >
                  {channels.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
            )}
            {!made && !failure && dialog.callout && (
              <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>
            )}
            <div role="status" className="empty:hidden">
              {failure && (
                <Alert
                  variant={failure.silent ? "warning" : "danger"}
                  title={failure.silent ? t("dialogs.botUnanswered.title") : tPages("not-saved")}
                  message={failure.message}
                />
              )}
              {made && (
                <FactList
                  layout="aligned"
                  items={(["url", "dialect", "proof"] as const).map((id) => ({
                    id,
                    label: words(`bot.${id}`),
                    value: <Cell kind="code" value={made[id]} />,
                    missingReason: tPages("not-set"),
                  }))}
                />
              )}
            </div>
          </>
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages(made ? "close" : "cancel")}
        </Button>
        {!made && channelId && (
          <Button type="button" onClick={() => void register()} loading={busy} disabled={busy}>
            {t(failure?.silent ? "dialogs.botUnanswered.confirm.label" : dialog.confirm.label)}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}

/** One update, with the references a kept payment is found by. What was written is never here. */
export function BotUpdateDialog({ record, onClose }: CustomDialogProps) {
  const update = record as Update;
  const { config, offered, reading, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const { detail } = update;
  const reference = detail?.reference ?? detail?.providerChargeId ?? detail?.chargeId;
  const facts: [id: string, kind: ColumnKind, value: CellValue][] = [
    ["status", "chip", updateStatus(update, reading)],
    ["id", "code", update.updateId],
    ["reason", "text", update.reason],
    ["received", "date", update.receivedAt],
    ["handled", "date", update.handledAt],
    ...(detail
      ? ([
          ["amount", "money", paidOf(update, reading)],
          ["reference", "code", detail.reference],
          ["charge", "code", detail.chargeId],
          ["provider-charge", "code", detail.providerChargeId],
        ] as [string, ColumnKind, CellValue][])
      : []),
  ];
  const name = `${update.kind} · ${update.updateId}`;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading
        dialog={config.dialogs.botUpdate!}
        values={{ name: `${update.kind} · ${words(`bot.${update.status}`)}` }}
      />
      <ModalBody scroll className="flex flex-col gap-5">
        <FactList
          items={facts.map(([id, kind, value]) => ({
            id,
            label: words(`bot.${id}`),
            value: value ? <Cell kind={kind} value={value} /> : undefined,
            missingReason: tPages("not-set"),
          }))}
        />
        {update.status === "KEPT" && detail && (
          <Note tone="warning">
            {words("bot.payment-kept")}
            {reference && offered(listPaymentTransactions) && (
              <Button asChild size="sm" variant="outline" className="mt-3 flex w-fit">
                <Link href={`/commerce/payment-transactions?q=${encodeURIComponent(reference)}`}>
                  {words("bot.find-payment")}
                </Link>
              </Button>
            )}
          </Note>
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
        {unsettled(update) && offered(settleChatBotUpdate) && (
          <Button
            type="button"
            variant="outline"
            onClick={() => tools.open("botSettle", update, name)}
          >
            {words("bot.settle")}
          </Button>
        )}
        {unsettled(update) && offered(retryChatBotUpdate) && (
          <Button type="button" onClick={() => tools.open("botRetry", update, name)}>
            {words("bot.retry")}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
