"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { createTermsDocumentVersion } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { Bodies } from "./Bodies";
import { languagesOf, stateOf, type Version } from "./documents";

/** One version, read and not changed. */
export function TextDialog({ record, onClose }: CustomDialogProps) {
  const { config, offered, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const version = record as Version;
  const dialog = config.dialogs.text!;
  const missingReason = tPages("not-set");

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading
        dialog={dialog}
        values={{ name: words("version", { n: version.version ?? 0 }) }}
      />
      <ModalBody scroll className="flex flex-col gap-5">
        <FactList
          items={[
            {
              id: "state",
              label: words("state-label"),
              value: <Cell kind="chip" value={stateOf(version, reading)} />,
              missingReason,
            },
            {
              id: "published",
              label: words("published"),
              value: <Cell kind="date" value={version.publishedAt} />,
              missingReason,
            },
            {
              id: "from",
              label: words("in-force-from"),
              value: version.effectiveAt ? (
                <Cell kind="date" value={version.effectiveAt} />
              ) : (
                words("when-published")
              ),
              missingReason,
            },
            {
              id: "languages",
              label: words("languages"),
              value: <Cell kind="code" value={languagesOf(version)} />,
              missingReason,
            },
            {
              id: "id",
              label: words("version-id"),
              value: <Cell kind="code" value={version.id} />,
              missingReason,
            },
          ]}
        />
        <Bodies bodies={version.bodies} />
        {version.state !== "draft" && <Note tone="info">{words("fixed-note")}</Note>}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t(dialog.confirm.label)}
        </Button>
        {version.state !== "draft" && offered(createTermsDocumentVersion) && (
          <Button type="button" onClick={() => tools.go("newVersion")}>
            {words("new-version")}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
