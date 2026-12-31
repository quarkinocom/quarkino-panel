"use client";
import * as React from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { isAppError, type AppError } from "@/lib/api/app-error";
import {
  downloadCaseDocument,
  mintCaseDocumentDownloadToken,
} from "@/lib/api/generated/quarkino-operations";
import { useApi } from "@/lib/api/react/hooks";
import { useStepUpRun } from "@/lib/api/react/step-up";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import { RefusalDialog } from "@/lib/pages/RefusalDialog";
import { fillPath } from "@/lib/pages/schema";

/** A document of the open case, or one of the queue, which says which case it is on. */
type Asked = { id: string; type: string; caseId?: string | null };

/**
 * Hands over one document of a person. Each try spends a ticket of its own, which
 * is asked for in the same press and written nowhere: one that was used, came too
 * late or was refused is never sent twice.
 */
export function DownloadDialog({ record, onClose }: CustomDialogProps) {
  const { id: docId, type, caseId } = record as Asked;
  const { config, params, perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const api = useApi();
  const withStepUp = useStepUpRun();
  const [busy, setBusy] = React.useState(false);
  const [failure, setFailure] = React.useState<AppError | null>(null);
  const values = { name: type };

  const download = async () => {
    setBusy(true);
    const own = { id: caseId ?? params.id ?? "", docId };
    try {
      const { token } = await withStepUp(() =>
        api.request<Answer<"mintCaseDocumentDownloadToken">>({
          method: mintCaseDocumentDownloadToken.method,
          path: fillPath(mintCaseDocumentDownloadToken.path, own),
        }),
      );
      await perform(downloadCaseDocument, { params: own, query: { token }, once: true });
      onClose();
    } catch (error) {
      if (!isAppError(error)) throw error;
      setFailure(error);
    } finally {
      setBusy(false);
    }
  };

  // The opening of a person's document could not be written down, so it was not opened.
  if (failure?.key === "case.document_not_recorded") {
    return (
      <RefusalDialog
        dialog={config.dialogs.docNotRecorded!}
        values={values}
        error={failure}
        onClose={onClose}
        action={
          <Button type="button" loading={busy} onClick={() => void download()}>
            {t("dialogs.docNotRecorded.confirm.label")}
          </Button>
        }
      />
    );
  }
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.download!} values={values} />
      <ModalBody className="flex flex-col gap-4">
        <Note tone="info">{reading.words("ticket-note")}</Note>
        {failure && (
          <div role="alert">
            <Note tone="danger">{failure.message}</Note>
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("cancel")}
        </Button>
        <Button type="button" loading={busy} onClick={() => void download()}>
          {t("dialogs.download.confirm.label")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
