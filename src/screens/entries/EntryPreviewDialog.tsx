"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { isAppError } from "@/lib/api/app-error";
import {
  mintEntryPreviewToken,
  revokeEntryPreviewTokens,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { languageName, type EntryRow } from "./entries";

/** Makes a link that shows the last save, draft or not, and hands it over. */
export function EntryPreviewDialog({ record, onClose }: CustomDialogProps) {
  const { config, offered, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const { id = "", title = "", locale = "" } = record as EntryRow;
  const [link, setLink] = React.useState<Answer<"mintEntryPreviewToken"> | null>(null);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const dialog = config.dialogs.preview!;

  const make = async () => {
    setBusy(true);
    setFailure(null);
    try {
      setLink(
        (await perform(mintEntryPreviewToken, {
          params: { id },
        })) as Answer<"mintEntryPreviewToken">,
      );
    } catch (error) {
      if (!isAppError(error)) throw error;
      setFailure(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        <div role="status" className="flex flex-col gap-5 empty:hidden">
          {link && (
            <>
              <CodeBlock
                label={t(dialog.title)}
                code={link.url ?? link.token}
                copy={{ label: words("copy"), copiedLabel: words("copied") }}
              />
              <FactList
                items={[
                  {
                    id: "valid",
                    label: words("valid-for"),
                    value: words("minutes", { count: Math.round(link.expiresInSeconds / 60) }),
                    missingReason: words("empty"),
                  },
                  {
                    id: "language",
                    label: words("language"),
                    value: languageName(locale, reading),
                    missingReason: words("empty"),
                  },
                ]}
              />
              {!link.url && <Note tone="warning">{words("token-only")}</Note>}
            </>
          )}
        </div>
        {failure && <Alert variant="danger" title={tPages("not-saved")} message={failure} />}
        <p className="text-theme-sm text-foreground-muted">{words("wrong-hands")}</p>
      </ModalBody>
      <ModalFooter>
        {offered(revokeEntryPreviewTokens) && (
          <Button
            type="button"
            variant="outline"
            onClick={() => tools.open("revoke", record, title)}
          >
            {words("revoke-all")}
          </Button>
        )}
        <Button type="button" loading={busy} onClick={() => void make()}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
