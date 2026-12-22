"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import { locales } from "@/i18n/config";
import {
  bindNotificationChannelPattern,
  listNotificationChannelPatterns,
} from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps, RowSource } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { useRows } from "@/lib/pages/PageTable";

import { eventGroups, flatten, type EventGroup } from "./notifications";
import { patternBody, patternFields, type Pattern } from "./patterns";

/** As many events as one answer holds. */
const EVENTS = emptyListQuery(100);

const isPattern = (record: unknown): record is Pattern =>
  typeof record === "object" && record !== null && "patternRef" in record;

/** Binds a pattern, or another in the place of one, and says what the gateway thinks of it. */
export function BindPatternDialog({ record, onClose }: CustomDialogProps) {
  // From the block's own button it is about the channel.
  const bound = isPattern(record) ? record : undefined;
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const [answer, setAnswer] = React.useState<Answer<"bindNotificationChannelPattern"> | null>(null);
  const { record: takes } = useRecord<Answer<"listNotificationChannelPatterns">>({
    operation: listNotificationChannelPatterns,
  });
  const { result } = useRows(eventGroups as RowSource<unknown>, EVENTS);
  const dialog = config.dialogs.bindPattern!;

  const events = flatten((result?.items ?? []) as readonly EventGroup[]).map(({ key, label }) => ({
    value: key,
    label: `${label} · ${key}`,
  }));
  if (bound && !events.some(({ value }) => value === bound.eventKey))
    events.unshift({ value: bound.eventKey, label: bound.eventKey });

  const check = answer?.check;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        <div role="status" className="empty:hidden">
          {answer && (
            <Alert
              variant={!check ? "info" : check.usable === false ? "warning" : "success"}
              title={
                !check
                  ? t(dialog.toast!)
                  : words(check.usable === false ? "pattern-unusable" : "pattern-usable")
              }
              message={
                !check
                  ? words("pattern-unasked")
                  : check.status
                    ? words("pattern-status", { status: check.status })
                    : t(dialog.toast!)
              }
            />
          )}
        </div>
        {answer ? (
          <Button type="button" variant="outline" className="self-end" onClick={onClose}>
            {words("close")}
          </Button>
        ) : (
          <>
            {takes && (
              <Note tone="info">
                {words(takes.params === "named" ? "named-parameters" : "positional-parameters")}
              </Note>
            )}
            {result?.hasMore && <Note tone="warning">{words("events-cut")}</Note>}
            <PageForm
              groups={[{ id: "pattern", fields: dialog.fields ?? [] }]}
              bindings={patternFields(events)}
              initial={
                bound
                  ? {
                      eventKey: bound.eventKey,
                      audience: bound.audience,
                      locale: bound.locale,
                      patternRef: bound.patternRef,
                      params: bound.params,
                    }
                  : {
                      audience: "USER",
                      locale: locales.find((one) => one === reading.locale) ?? locales[0],
                    }
              }
              submitLabel={t(dialog.confirm.label)}
              successMessage={t(dialog.toast!)}
              cancel={
                <Button type="button" variant="outline" onClick={onClose}>
                  {tPages("cancel")}
                </Button>
              }
              onSubmit={async (values) => {
                setAnswer(
                  (await perform(bindNotificationChannelPattern, {
                    body: patternBody(values),
                  })) as Answer<"bindNotificationChannelPattern">,
                );
              }}
            />
          </>
        )}
      </ModalBody>
    </Modal>
  );
}
