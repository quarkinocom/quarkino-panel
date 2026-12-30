"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { Progress } from "@/components/ui/progress";
import { SkeletonText } from "@/components/ui/skeleton";
import { getExportQuota, listUsers } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatDate, formatNumber } from "@/lib/format";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { UserPicker } from "../users/UserPicker";

type Quota = Answer<"getExportQuota">;

const own: RecordSource<Quota> = { operation: getExportQuota };

/** Over the jobs: how much was taken. Nothing is said where it cannot be read. */
export function QuotaLine() {
  const { reading, tools } = usePage();
  const { locale, words } = reading;
  const { record } = useRecord(own);
  if (typeof record?.rows !== "number" || typeof record.threshold !== "number") return null;
  return (
    <Note tone={record.exceeded ? "warning" : "info"}>
      <strong className="mb-1 block">
        {words("quota-line", {
          used: formatNumber(record.rows, { locale }),
          limit: formatNumber(record.threshold, { locale }),
          days: record.periodDays ?? 30,
        })}
      </strong>
      {words("quota-never-blocks")}{" "}
      <button
        type="button"
        aria-haspopup="dialog"
        className="focus-visible:outline-ring rounded-mark font-medium underline focus-visible:outline-2 focus-visible:outline-offset-2"
        onClick={() => tools.open("quota")}
      >
        {words("quota-details")}
      </button>
    </Note>
  );
}

/** The figures in full, of oneself or, with the right to supervise, of another operator. */
export function QuotaDialog({ onClose }: CustomDialogProps) {
  const { config, offered, reading } = usePage();
  const tPages = useTranslations("pages");
  const { locale, words } = reading;
  const [ownerId, setOwnerId] = React.useState<string | null>(null);
  const source = React.useMemo<RecordSource<Quota>>(
    () => (ownerId ? { ...own, query: () => ({ ownerId }) } : own),
    [ownerId],
  );
  const { error, record, refetch } = useRecord(source);
  const number = (value: number | undefined) =>
    value === undefined ? undefined : formatNumber(value, { locale });
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.quota!} />
      <ModalBody scroll className="flex flex-col gap-5">
        {offered(listUsers) && (
          <UserPicker
            label={words("quota-whose")}
            description={words("quota-whose-help")}
            value={ownerId}
            onChange={setOwnerId}
          />
        )}
        {error && !record ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : !record ? (
          <SkeletonText lines={5} />
        ) : (
          <>
            <Progress
              label={words("quota-used")}
              value={Math.min(record.rows ?? 0, record.threshold ?? 0)}
              max={record.threshold || 1}
              tone={record.exceeded ? "warning" : "progress"}
              readout="percent"
            />
            <FactList
              items={[
                {
                  id: "rows",
                  label: words("quota-rows", { days: record.periodDays ?? 30 }),
                  value: number(record.rows),
                },
                {
                  id: "threshold",
                  label: words("quota-threshold"),
                  value: number(record.threshold),
                },
                { id: "files", label: words("quota-files"), value: number(record.jobs) },
                {
                  id: "since",
                  label: words("quota-since"),
                  value: record.since && formatDate(record.since, { locale }),
                },
                {
                  id: "over",
                  label: words("quota-over"),
                  value: words(record.exceeded ? "yes" : "no"),
                },
                {
                  id: "hour",
                  label: words("quota-hour"),
                  value:
                    record.requestLimit && words("quota-at-most", { max: record.requestLimit.max }),
                },
                {
                  id: "lists",
                  label: words("quota-lists"),
                  value: record.definitionKeys?.length ? (
                    <bdi dir="ltr">{record.definitionKeys.join(", ")}</bdi>
                  ) : undefined,
                },
              ].map((item) => ({ ...item, missingReason: tPages("not-set") }))}
            />
            <Note tone="info">{words("quota-counts")}</Note>
          </>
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
