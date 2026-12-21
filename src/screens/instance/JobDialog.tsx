"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { retrySystemQueueFailedJob } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { Cell } from "@/lib/pages/cells";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { Job } from "./system";

/** What the server says of a failed job. The data it was queued with is not in it. */
export function JobDialog({ record, onClose }: CustomDialogProps) {
  const { config, offered, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const { words } = reading;
  const job = record as Job;
  const dialog = config.dialogs.job!;

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ id: job.id }} />
      <ModalBody scroll className="flex flex-col gap-5">
        <FactList
          items={[
            {
              id: "name",
              label: words("job-name"),
              value: <Cell kind="code" value={job.name} />,
              missingReason: tPages("not-set"),
            },
            {
              id: "attempts",
              label: words("job-attempts"),
              value: <Cell kind="num" value={job.attempts} />,
              missingReason: tPages("not-set"),
            },
            {
              id: "created",
              label: words("job-created"),
              value: <Cell kind="date" value={job.createdAt} />,
              missingReason: tPages("not-set"),
            },
            {
              id: "failed",
              label: words("job-failed"),
              value: <Cell kind="date" value={job.failedAt} />,
              missingReason: tPages("not-set"),
            },
          ]}
        />
        <CodeBlock
          code={job.error}
          caption={words("job-error")}
          copy={{ label: words("copy"), copiedLabel: words("copied") }}
        />
        <Note tone="info">{words("job-note")}</Note>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t(dialog.confirm.label)}
        </Button>
        {offered(retrySystemQueueFailedJob) && (
          <Button type="button" onClick={() => tools.open("retry", job, job.id)}>
            {words("retry")}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
