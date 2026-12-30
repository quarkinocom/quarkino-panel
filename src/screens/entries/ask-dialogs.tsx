"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter, ModalHeader, ModalMedallion } from "@/components/ui/modal";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isAppError, type AppError } from "@/lib/api/app-error";
import {
  getEntryTranslationGroup,
  publishEntry,
  rollbackEntryVersion,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatList } from "@/lib/format";
import type { CustomDialogProps, FieldBindings } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { PageIcon } from "@/lib/pages/icons";
import { keep } from "@/lib/pages/kept";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { DialogForm } from "./DialogForm";
import {
  coverage,
  coverageChip,
  languageName,
  lastJobKey,
  statusChip,
  thisEntry,
  translationBody,
  type Entry,
  type EntryRow,
  type Job,
  type Version,
} from "./entries";
import { templateFields } from "./templates";
import { useTypeFields } from "./useKnown";
import { useLayout } from "./useLayout";

/* ---- Publishing --------------------------------------------------------- */

/** The entries a field points at that are not published, as the refusal names them. */
export function unpublishedIn(error: AppError, field: string): { id: string; name: string }[] {
  const all = error.details?.fieldParams as
    Record<string, { titles?: unknown; entryIds?: unknown } | undefined> | undefined;
  const { titles, entryIds } = all?.[field] ?? {};
  if (typeof entryIds !== "string" || entryIds === "") return [];
  const ids = entryIds.split(",");
  // Several titles come in one line, and a title may hold a comma of its own.
  const names =
    typeof titles === "string" ? (ids.length === 1 ? [titles] : titles.split(", ")) : [];
  return ids.map((id, index) => ({
    id,
    name: names.length === ids.length ? names[index]! : id,
  }));
}

/**
 * Puts an entry on the site. One that points at entries nobody can read yet is
 * refused, field by field, in the server's words and with a way to each of them.
 */
export function PublishDialog({ record, onClose }: CustomDialogProps) {
  const { config, perform, reading, t, viewHref } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { id = "", title = "", contentTypeId } = record as EntryRow;
  const [refused, setRefused] = React.useState<AppError | null>(null);
  const { fields = [] } = useTypeFields(refused?.fields ? contentTypeId : undefined);
  const dialog = config.dialogs.publish!;
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      icon={dialog.icon && <PageIcon name={dialog.icon} />}
      title={t(dialog.title, { name: title })}
      description={dialog.body ? t(dialog.body) : ""}
      confirmLabel={t(dialog.confirm.label)}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        setRefused(null);
        try {
          await perform(publishEntry, { params: { id } });
        } catch (error) {
          if (isAppError(error)) setRefused(error);
          throw error;
        }
        toast({ title: t(dialog.toast!), variant: "success" });
      }}
    >
      {refused?.fields && (
        <ul className="flex flex-col gap-3">
          {Object.entries(refused.fields).map(([key, message]) => (
            <li key={key} className="flex flex-col items-start gap-2">
              <p className="text-theme-sm text-foreground">
                <bdi className="font-medium">
                  {fields.find((field) => field.key === key)?.label ?? key}
                </bdi>
                {": "}
                {message}
              </p>
              {unpublishedIn(refused, key).map((one) => (
                <Button key={one.id} asChild size="sm" variant="outline">
                  <Link href={viewHref("detail", { id: one.id })} onClick={onClose}>
                    {words("open-it", { name: one.name })}
                  </Link>
                </Button>
              ))}
            </li>
          ))}
        </ul>
      )}
    </ConfirmDialog>
  );
}

/* ---- Going back to a version -------------------------------------------- */

/** The field a version holds that the server may no longer take: its tax class was deleted. */
const TAX_CLASS = "tax_class";

export function RollbackDialog({ record, onClose }: CustomDialogProps) {
  const { config, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const version = record as Version;
  const [refused, setRefused] = React.useState<string | null>(null);
  // The question closes itself once it is answered, before the refusal is drawn.
  const ended = React.useRef(false);
  const { record: entry } = useRecord(thisEntry);
  const { fields = [] } = useTypeFields(refused === null ? undefined : entry?.contentTypeId);
  const dialog = config.dialogs.rollback!;

  if (refused !== null) {
    return (
      <Modal isOpen onClose={onClose} layout="sections">
        <ModalHeader
          medallion={
            <ModalMedallion tone="primary">
              <PageIcon name="alert" className="size-6" />
            </ModalMedallion>
          }
          title={words("rollback-refused")}
          description={words("rollback-refused-body")}
        />
        <ModalBody>
          <Alert
            variant="danger"
            title={fields.find(({ key }) => key === TAX_CLASS)?.label ?? TAX_CLASS}
            message={refused}
          />
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {tPages("close")}
          </Button>
          <Button type="button" onClick={() => tools.open("version", version)}>
            {words("view-compare")}
          </Button>
        </ModalFooter>
      </Modal>
    );
  }
  return (
    <ConfirmDialog
      open
      onOpenChange={(next) => {
        if (!next && !ended.current) onClose();
      }}
      tone="danger"
      icon={dialog.icon && <PageIcon name={dialog.icon} />}
      title={t(dialog.title, { number: version.versionNumber })}
      description={dialog.body ? t(dialog.body) : ""}
      confirmLabel={t(dialog.confirm.label)}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        try {
          await perform(rollbackEntryVersion, { params: { versionId: version.id } });
        } catch (error) {
          const gone = isAppError(error) ? error.fields?.[TAX_CLASS] : undefined;
          if (gone === undefined) throw error;
          ended.current = true;
          setRefused(gone);
          return;
        }
        toast({ title: t(dialog.toast!), variant: "success" });
      }}
    >
      {dialog.callout && <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>}
    </ConfirmDialog>
  );
}

/* ---- Translating by machine --------------------------------------------- */

type Group = Answer<"getEntryTranslationGroup">;
const group = { operation: getEntryTranslationGroup };

/** The one of the three that never touches a text that is there. */
const ONLY_MISSING = "only-missing-languages";
const MODES = {
  [ONLY_MISSING]: "missing",
  "only-stale-fields": "stale",
  overwrite: "overwrite",
} as const;

/** Each language with where its text stands, since rewriting one may take a page off the site. */
export function TranslateDialog({ onClose }: CustomDialogProps) {
  const { config, offered, reading, t, tools } = usePage();
  const { words, locale } = reading;
  const { record: entry } = useRecord(thisEntry);
  const { record: sisters, error, refetch } = useRecord<Group>(group);
  const { record: covered } = useRecord(coverage);
  // Rewriting what is on the site asks for the right to publish.
  const rewrites = offered(publishEntry);
  const modes = config.dialogs.translate!.fields!.find(({ id }) => id === "mode")!.options!;
  const others = (sisters?.entries ?? []).filter((one) => one.locale !== entry?.locale);
  const live = others.flatMap(({ locale: code, status }) =>
    code && status === "PUBLISHED" ? [code] : [],
  );
  const named = (code: string, state?: string) =>
    state
      ? words("into-state", { language: languageName(code, reading), state })
      : languageName(code, reading);

  const bindings: FieldBindings = {
    to: {
      name: "to",
      errors: ["targetLocales", "automation.run_exceeds_hourly_limit"],
      options: () => [
        ...(sisters?.missingLocales ?? []).map((code) => ({
          value: code,
          label: named(code, words("coverage-missing")),
        })),
        ...others.map(({ locale: code = "", status }) => ({
          value: code,
          label: named(
            code,
            (status === "PUBLISHED"
              ? statusChip(status, reading)
              : coverageChip(covered?.locales?.find((one) => one.locale === code)?.state, reading)
            )?.label,
          ),
        })),
      ],
    },
    mode: {
      name: "mode",
      options: () =>
        modes
          .filter(({ id }) => rewrites || id === ONLY_MISSING)
          .map(({ id, label, description }) => ({
            value: MODES[id as keyof typeof MODES],
            label: t(label),
            description: description && t(description),
          })),
    },
    only: { name: "only", when: ({ mode }) => mode !== "stale" },
  };

  return (
    <DialogForm
      id="translate"
      about={entry}
      ready={entry !== undefined && sisters !== undefined}
      onClose={onClose}
      initial={{ mode: MODES[ONLY_MISSING] }}
      bindings={bindings}
      says={({ to, mode }) => {
        const leaving = live.filter((code) => Array.isArray(to) && to.includes(code));
        if (mode === "missing" || leaving.length === 0) return null;
        const languages = formatList(
          leaving.map((code) => languageName(code, reading)),
          { locale },
        );
        return <Note tone="warning">{words("translate-live", { languages })}</Note>;
      }}
      request={(values) => ({
        body: translationBody(
          values as { to?: unknown; mode?: unknown; only?: unknown },
        ) satisfies Body<"translateEntry">,
      })}
      after={(answer) => {
        const { job } = answer as { job?: Job };
        if (!job?.id || !job.entryId) return;
        keep(lastJobKey(job.entryId), job.id);
        tools.open("job", { id: job.entryId });
      }}
    >
      {!rewrites && <Note tone="info">{words("translate-needs-publish")}</Note>}
      {!sisters &&
        (error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonText lines={4} />
        ))}
    </DialogForm>
  );
}

/* ---- A layout from a template ------------------------------------------- */

/** Says how many rows the page has, and how many it would: it may hold fifty. */
export function ApplyTemplateDialog({ record, onClose }: CustomDialogProps) {
  const { reading } = usePage();
  const { words } = reading;
  const entry = record as Entry;
  const layout = useLayout();
  // Filled as the choices are read, so the form can count the rows of the one chosen.
  const [counted] = React.useState(() => new Map<string, number>());
  return (
    <DialogForm
      id="applyTemplate"
      about={entry}
      onClose={onClose}
      initial={{ mode: "append" }}
      bindings={templateFields(entry, counted)}
      says={({ templateId, mode }) => {
        const added = counted.get(String(templateId ?? ""));
        if (added === undefined || !layout.ready) return null;
        const rows = layout.rows.length;
        return (
          <Note tone="info">
            {words("page-holds", {
              rows,
              blocks: layout.blocks.length,
              next: mode === "replace" ? added : rows + added,
            })}
          </Note>
        );
      }}
      request={({ templateId, mode }) => ({
        body: {
          templateId: String(templateId ?? ""),
          mode: mode as Body<"applyEntryLayoutTemplate">["mode"],
        } satisfies Body<"applyEntryLayoutTemplate">,
      })}
    />
  );
}
