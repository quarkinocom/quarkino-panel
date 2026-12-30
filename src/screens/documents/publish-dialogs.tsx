"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  getTermsDocument,
  publishTermsDocumentVersion,
} from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import {
  languagesOf,
  moment,
  movedOn,
  upcoming,
  versionIn,
  type Document,
  type Version,
} from "./documents";

/** The refusals that need more than a sentence, and the dialog of each. */
const REFUSED: Readonly<Record<string, string>> = {
  "documents.version_never_in_force": "publishNever",
  "documents.draft_changed": "publishChanged",
};

/**
 * Fixes a draft for good. The server publishes the text it holds, whoever saved it
 * last, so the draft is read again first and one that moved is not published.
 */
export function PublishDialog({ record, onClose }: CustomDialogProps) {
  const draft = record as Version;
  const { config, params, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { record: document, refetch } = useRecord<Document>({ operation: getTermsDocument });
  const dialog = config.dialogs.publish!;
  const n = draft.version ?? 0;
  const date = draft.effectiveAt ? moment(draft.effectiveAt, reading) : null;
  const next = document && upcoming(document);
  /** Another dialog takes this one's place, so this one is never done. */
  const insteadOf = (id: string, subject: unknown) => {
    tools.open(id, subject, words("version", { n }));
    return new Promise<never>(() => {});
  };

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t(dialog.title, { n })}
      description={t(dialog.body!, {
        when: date ? words("from-date", { date }) : words("from-now"),
      })}
      confirmLabel={t(dialog.confirm.label)}
      cancelLabel={tPages("cancel")}
      typed={`v${n}`}
      disabled={!document}
      onConfirm={async () => {
        const now = (await refetch({ throwOnError: true })).data as Document;
        if (movedOn(draft, versionIn(now, n))) return insteadOf("publishChanged", draft);
        try {
          await perform(publishTermsDocumentVersion, {
            params: { key: params.key!, version: String(n) },
          });
        } catch (error) {
          const said = isAppError(error) && error.key ? REFUSED[error.key] : undefined;
          if (said) return insteadOf(said, { error, record: draft });
          throw error;
        }
        toast({ title: t(dialog.toast!, { n }), variant: "success" });
      }}
    >
      <div className="flex flex-col gap-4">
        <div className="border-warning/30 bg-warning-subtle rounded-control flex flex-col gap-1 border p-4">
          <p className="text-theme-sm text-foreground-muted">{words("in-force-from")}</p>
          <p className="text-title-sm text-foreground font-semibold">
            {date ?? words("right-away")}
          </p>
          <p className="text-theme-sm text-foreground-muted">{words("cannot-change")}</p>
        </div>
        <FactList
          layout="aligned"
          items={[
            {
              id: "languages",
              label: words("languages"),
              value: <bdi className="font-mono">{languagesOf(draft)}</bdi>,
              missingReason: tPages("not-set"),
            },
            ...(next
              ? [
                  {
                    id: "before",
                    label: words("before-then"),
                    value: words("before-next", {
                      n: next.version ?? 0,
                      date: moment(next.effectiveAt, reading),
                    }),
                    missingReason: tPages("not-set"),
                  },
                ]
              : []),
          ]}
        />
        <Note tone="warning">{t(dialog.callout!.body)}</Note>
      </div>
    </ConfirmDialog>
  );
}

/**
 * A draft that was not published, and the way to its page. What the panel itself
 * saw first has no sentence of the server's: the config has that sentence's words.
 */
function notPublished(id: "publishNever" | "publishChanged") {
  return function NotPublishedDialog({ record, onClose }: CustomDialogProps) {
    const refused = "error" in (record as object) ? (record as Refusal<Version>) : null;
    const draft = refused ? refused.record : (record as Version);
    const { config, t, tools } = usePage();
    const tPages = useTranslations("pages");
    const dialog = config.dialogs[id]!;
    return (
      <Modal isOpen onClose={onClose} layout="sections">
        <DialogHeading dialog={dialog} />
        <ModalBody>
          <Alert
            variant="warning"
            title={refused ? refused.error.message : t(dialog.callout!.body)}
          />
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {tPages("close")}
          </Button>
          <Button
            type="button"
            onClick={() => {
              onClose();
              tools.go("version", { version: String(draft.version) });
            }}
          >
            {t(dialog.confirm.label)}
          </Button>
        </ModalFooter>
      </Modal>
    );
  };
}
export const PublishNeverDialog = notPublished("publishNever");
export const PublishChangedDialog = notPublished("publishChanged");
