"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { SkeletonText } from "@/components/ui/skeleton";
import { StatusSteps } from "@/components/ui/status-steps";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AppError } from "@/lib/api/app-error";
import { getEntryVersion, translateEntry } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CellValue, CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { Cell } from "@/lib/pages/cells";
import { useKept } from "@/lib/pages/kept";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { compared, inheritedRows, NOTHING_KNOWN } from "./content";
import {
  inheritance,
  isOver,
  jobChip,
  jobOf,
  languageName,
  lastJobKey,
  moment,
  statusChip,
  thisEntry,
  type Entry,
  type Version,
} from "./entries";
import { useKnown, useTypeFields } from "./useKnown";

/** A dialog that only shows something, and is closed. */
function ReadDialog({
  id,
  values,
  onClose,
  extra,
  children,
}: {
  id: string;
  values?: Record<string, string | number>;
  onClose: () => void;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { config, t } = usePage();
  const dialog = config.dialogs[id]!;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={values} />
      <ModalBody scroll className="flex flex-col gap-5">
        {children}
      </ModalBody>
      <ModalFooter>
        {extra}
        <Button type="button" variant="outline" onClick={onClose}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

const Pending = ({ error, onRetry }: { error: AppError | null; onRetry: () => void }) =>
  error ? <ReadFailure error={error} onRetry={onRetry} /> : <SkeletonText lines={4} />;

interface Line {
  id: string;
  cells: readonly CellValue[];
}

/** `heads` are keys under `words`. */
function Lines({ heads, lines }: { heads: readonly string[]; lines: readonly Line[] }) {
  const { words } = usePage().reading;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {heads.map((head) => (
            <TableHead key={head}>{words(head)}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {lines.map(({ id, cells }) => (
          <TableRow key={id}>
            {cells.map((value, index) => (
              <TableCell key={heads[index]}>
                <Cell kind="text" value={value} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** Field by field: what the entry says, what the page above it does, and which wins. */
export function EffectiveDialog({ record, onClose }: CustomDialogProps) {
  const { reading } = usePage();
  const { words } = reading;
  const { fields } = useTypeFields((record as Entry).contentTypeId);
  const { record: answer, error, refetch } = useRecord(inheritance);
  const lines = answer ? inheritedRows(answer, fields ?? [], reading) : [];
  return (
    <ReadDialog id="effective" onClose={onClose}>
      {!answer ? (
        <Pending error={error} onRetry={() => void refetch()} />
      ) : lines.length === 0 ? (
        <p>{words("nothing-inherited")}</p>
      ) : (
        <Lines
          heads={["field", "own", "inherited", "effective"]}
          lines={lines.map(({ key, label, own, inherited, isOwn }) => ({
            id: key,
            cells: [
              label,
              own,
              inherited,
              isOwn
                ? { label: words("own"), tone: "progress" }
                : { label: words("inherited"), tone: "neutral" },
            ],
          }))}
        />
      )}
    </ReadDialog>
  );
}

type FullVersion = NonNullable<Answer<"getEntryVersion">["version"]>;

/** What has changed since a version, and nothing that has not. */
export function VersionDialog({ record, onClose }: CustomDialogProps) {
  const { reading } = usePage();
  const { words } = reading;
  const { id: versionId, versionNumber } = record as Version;
  const then = useRecord<FullVersion>({
    operation: getEntryVersion,
    params: ({ id = "" }) => ({ id, versionId }),
    pick: ({ version }: Answer<"getEntryVersion">) => version,
  });
  const now = useRecord(thisEntry);
  const { fields } = useTypeFields(now.record?.contentTypeId);
  const knownThen = useKnown(fields, then.record?.data);
  const knownNow = useKnown(fields, now.record?.data);
  const known = {
    assets: { ...(knownThen ?? NOTHING_KNOWN).assets, ...knownNow?.assets },
    names: { ...(knownThen ?? NOTHING_KNOWN).names, ...knownNow?.names },
  };
  const read = then.record && now.record;
  const lines = read ? compared(then.record!, now.record!, fields ?? [], reading, known) : [];
  const status = (value: string | undefined) => statusChip(value, reading);

  return (
    <ReadDialog id="version" values={{ number: versionNumber }} onClose={onClose}>
      {!read ? (
        <Pending
          error={then.error ?? now.error}
          onRetry={() => {
            void then.refetch();
            void now.refetch();
          }}
        />
      ) : (
        <>
          <FactList
            items={[
              {
                id: "when",
                label: words("made-at"),
                value: moment(then.record!.createdAt, reading),
                missingReason: words("empty"),
              },
              {
                id: "who",
                label: words("made-by"),
                value: then.record!.createdBy?.displayName,
                missingReason: words("empty"),
              },
            ]}
          />
          {lines.length === 0 && then.record!.status === now.record!.status ? (
            <p>{words("no-difference")}</p>
          ) : (
            <Lines
              heads={["field", "that-version", "now"]}
              lines={[
                ...lines.map(({ key, label, then: before, now: after }) => ({
                  id: key,
                  cells: [label, before, after],
                })),
                ...(then.record!.status === now.record!.status
                  ? []
                  : [
                      {
                        id: "entry-status",
                        cells: [
                          words("status"),
                          status(then.record!.status),
                          status(now.record!.status),
                        ],
                      },
                    ]),
              ]}
            />
          )}
        </>
      )}
    </ReadDialog>
  );
}

/** How far a translation is, language by language. */
export function JobDialog({ record, onClose }: CustomDialogProps) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const id = (record as Entry).id!;
  const [jobId] = useKept(lastJobKey(id));
  const {
    record: job,
    error,
    isFetching,
    refetch,
  } = useRecord(jobId ? jobOf(id, jobId) : undefined);
  const status = job?.status ?? "QUEUED";
  const over = job ? isOver(job) : false;

  return (
    <ReadDialog
      id="job"
      onClose={onClose}
      extra={
        over ? (
          offered(translateEntry) && (
            <Button type="button" onClick={() => tools.open("translate", { id })}>
              {words("translate-again")}
            </Button>
          )
        ) : (
          <Button type="button" loading={isFetching} onClick={() => void refetch()}>
            {words("ask-again")}
          </Button>
        )
      }
    >
      {!job ? (
        <Pending error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <StatusSteps
            label={words("job-steps")}
            current={over ? "over" : status}
            steps={[
              { id: "QUEUED", label: words("job-QUEUED") },
              { id: "RUNNING", label: words("job-RUNNING") },
              {
                id: "over",
                label: over ? (jobChip(status, reading)?.label ?? status) : words("job-COMPLETED"),
                state: over ? (status === "FAILED" ? "failed" : "done") : undefined,
              },
            ]}
          />
          <Note tone="info">{words("job-final")}</Note>
          {(job.results ?? []).length > 0 && (
            <Lines
              heads={["language", "field", "result", "reason"]}
              lines={job.results!.map(({ locale = "", path = "", ok, errorClass }) => ({
                id: `${locale}/${path}`,
                cells: [
                  locale === "*" ? words("every-language") : languageName(locale, reading),
                  path === "*" ? words("every-field") : path,
                  ok
                    ? { label: words("done"), tone: "success" }
                    : { label: words("not-done"), tone: "danger" },
                  errorClass,
                ],
              }))}
            />
          )}
          <FactList
            items={[
              {
                id: "started",
                label: words("started"),
                value: moment(job.createdAt, reading),
                missingReason: words("empty"),
              },
              {
                id: "usage",
                label: words("usage"),
                value:
                  job.usageUnits === undefined
                    ? undefined
                    : words("units", { count: job.usageUnits }),
                missingReason: words("empty"),
              },
            ]}
          />
        </>
      )}
    </ReadDialog>
  );
}
