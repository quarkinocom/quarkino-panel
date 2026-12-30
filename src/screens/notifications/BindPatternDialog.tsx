"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody } from "@/components/ui/modal";
import { locales } from "@/i18n/config";
import {
  bindNotificationChannelPattern,
  listNotificationChannelPatterns,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatList } from "@/lib/format";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import type { Unbound } from "./bound-patterns";
import { PatternCheck } from "./PatternCheck";
import { useEvents } from "./useEvents";
import { patternBody, patternFields, type Pattern } from "./patterns";

const isUnbound = (record: unknown): record is Unbound =>
  typeof record === "object" &&
  record !== null &&
  "eventKey" in record &&
  !("patternRef" in record);

const isPattern = (record: unknown): record is Pattern =>
  typeof record === "object" && record !== null && "patternRef" in record;

/** Binds a pattern, or another in the place of one, and says what the gateway thinks of it. */
export function BindPatternDialog({ record, onClose }: CustomDialogProps) {
  // From the block's own button it is about the channel.
  const bound = isPattern(record) ? record : undefined;
  const wanted = isUnbound(record) ? record.eventKey : undefined;
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const [answer, setAnswer] = React.useState<Answer<"bindNotificationChannelPattern"> | null>(null);
  const { record: takes } = useRecord<Answer<"listNotificationChannelPatterns">>({
    operation: listNotificationChannelPatterns,
  });
  const { events: known = [], cut } = useEvents();
  const dialog = config.dialogs.bindPattern!;

  const events = known.map(({ key, label }) => ({
    value: key,
    label: `${label} · ${key}`,
  }));
  const named = bound?.eventKey ?? wanted;
  if (named && !events.some(({ value }) => value === named))
    events.unshift({ value: named, label: named });
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        <div role="status" className="empty:hidden">
          {answer && <PatternCheck answer={answer} />}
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
            {cut && <Note tone="warning">{words("events-cut")}</Note>}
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
                      ...(wanted && { eventKey: wanted }),
                      audience: "USER",
                      locale: locales.find((one) => one === reading.locale) ?? locales[0],
                    }
              }
              says={({ eventKey }) => {
                const variables = known.find(({ key }) => key === eventKey)?.variables ?? [];
                return variables.length > 0
                  ? words("variables-of", {
                      list: formatList([...variables], { locale: reading.locale }),
                    })
                  : null;
              }}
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
