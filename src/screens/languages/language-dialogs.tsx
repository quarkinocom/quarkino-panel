"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { Progress } from "@/components/ui/progress";
import { SkeletonText } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { getLocaleDefaultImpact, replaceLocales } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatNumber } from "@/lib/format";
import type { CustomDialogProps, Reading } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { languageName } from "../entries/entries";
import {
  changesIn,
  enabledAfter,
  isOn,
  languages,
  missingIn,
  withCode,
  type Draft,
  type Language,
} from "./languages";

/** What the save dialog is opened with. */
export interface Saving {
  draft: Draft;
  onSaved: () => void;
}

/** One change in a sentence, with what it leaves in the other language. */
function said(one: Language, draft: Draft, standard: string, fallback: string, reading: Reading) {
  const { words } = reading;
  const language = withCode(one.code, reading);
  if (!isOn(one, draft))
    return words("goes-off", { language, default: withCode(standard, reading) });
  const count = missingIn(one);
  return count > 0
    ? words("goes-on-missing", { language, count, fallback: languageName(fallback, reading) })
    : words("goes-on", { language });
}

/** Sends every switch at once, against the languages as they are now. */
export function SaveLanguagesDialog({ record, onClose }: CustomDialogProps) {
  const { draft, onSaved } = record as Saving;
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { record: now, error, isFetching, refetch } = useRecord(languages);
  // There is no version to save against: what a colleague saved meanwhile is read first.
  React.useEffect(() => void refetch(), [refetch]);

  const dialog = config.dialogs.save!;
  const changes = now ? changesIn(now, draft) : [];
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t(dialog.title)}
      description={t(dialog.callout!.body)}
      confirmLabel={t(dialog.confirm.label)}
      cancelLabel={tPages("cancel")}
      disabled={!now || isFetching || changes.length === 0}
      onConfirm={async () => {
        await perform(replaceLocales, {
          body: {
            enabled: enabledAfter(now!, draft),
            default: now!.default,
          } satisfies Body<"replaceLocales">,
        });
        toast({ title: t(dialog.toast!), variant: "success" });
        onSaved();
      }}
    >
      {error ? (
        <ReadFailure error={error} onRetry={() => void refetch()} />
      ) : !now || isFetching ? (
        <SkeletonText lines={3} />
      ) : changes.length === 0 ? (
        <Note tone="info">{words("no-changes")}</Note>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-theme-sm text-foreground font-medium">{words("changes")}</p>
          <ul className="text-theme-sm text-foreground-muted flex list-disc flex-col gap-1 ps-5">
            {changes.map((one) => (
              <li key={one.code}>{said(one, draft, now.default, now.fallback, reading)}</li>
            ))}
            <li>{words("default-stays", { language: withCode(now.default, reading) })}</li>
          </ul>
        </div>
      )}
    </ConfirmDialog>
  );
}

/** What the default dialog is opened with. */
export interface Choosing {
  code: string;
  /** Switches wait beside it, which it does not send. */
  pending: boolean;
}

const KINDS = new Set(["entry", "document"]);

/** What a new default leaves without a version to fall back to. It never refuses. */
export function NewDefaultDialog({ record, onClose }: CustomDialogProps) {
  const { code, pending } = record as Choosing;
  const { config, perform, reading, t } = usePage();
  const { words, locale } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const now = useRecord(languages);
  const impact = useRecord<Answer<"getLocaleDefaultImpact">>({
    operation: getLocaleDefaultImpact,
    query: () => ({ default: code }),
  });
  const dialog = config.dialogs.impact!;
  const language = languageName(code, reading);
  const kindOf = (type: string) => (KINDS.has(type) ? words(`type.${type}`) : type);
  const types = impact.record?.types ?? [];
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t(dialog.title, { language })}
      description={t(dialog.body!)}
      confirmLabel={t(dialog.confirm.label)}
      cancelLabel={tPages("cancel")}
      disabled={!now.record}
      onConfirm={async () => {
        const { enabled } = now.record!;
        await perform(replaceLocales, {
          body: {
            // The default has to be one of those that are on.
            enabled: enabled.includes(code) ? enabled : [...enabled, code],
            default: code,
          } satisfies Body<"replaceLocales">,
        });
        toast({ title: t(dialog.toast!, { language }), variant: "success" });
      }}
    >
      <div className="flex flex-col gap-4">
        {impact.error ? (
          <ReadFailure error={impact.error} onRetry={() => void impact.refetch()} />
        ) : !impact.record ? (
          <SkeletonText lines={3} />
        ) : (
          <>
            {types.map(({ entityType, groups, withoutLocale }) =>
              withoutLocale && groups !== null ? (
                <Note key={entityType} tone="warning">
                  {words("left-out", {
                    without: withoutLocale,
                    groups,
                    type: kindOf(entityType),
                    language,
                  })}
                </Note>
              ) : null,
            )}
            {types.length > 0 && (
              <TableScroll label={words("impact")}>
                <Table>
                  <TableCaption>{words("impact")}</TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{words("kind")}</TableHead>
                      <TableHead>{words("total")}</TableHead>
                      <TableHead>{words("without", { language })}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {types.map(({ entityType, groups, withoutLocale }) => (
                      <TableRow key={entityType}>
                        <TableHead scope="row">{kindOf(entityType)}</TableHead>
                        {[groups, withoutLocale].map((count, index) => (
                          <TableCell key={index}>
                            {count === null
                              ? words("not-counted")
                              : formatNumber(count, { locale })}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableScroll>
            )}
          </>
        )}
        <p className="text-theme-sm text-foreground-muted">{words("impact-note")}</p>
        {pending && <Note tone="info">{words("impact-pending")}</Note>}
      </div>
    </ConfirmDialog>
  );
}

/** How much of the system's messages each of its units has in one language. */
export function UnitsDialog({ record, onClose }: CustomDialogProps) {
  const { language: one, fallback } = record as { language: Language; fallback: string };
  const { config, reading } = usePage();
  const { words, locale } = reading;
  const tPages = useTranslations("pages");
  const { keys, translated, units } = one.catalogueCoverage;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading
        dialog={config.dialogs.units!}
        values={{ language: languageName(one.code, reading), code: one.code }}
      />
      <ModalBody scroll className="flex flex-col gap-5">
        <FactList
          items={[
            {
              id: "translated",
              label: words("units-translated"),
              value: words("translated", { translated, keys }),
              missingReason: "",
            },
            {
              id: "fallback",
              label: words("units-fallback", { fallback: languageName(fallback, reading) }),
              value: formatNumber(missingIn(one), { locale }),
              missingReason: "",
            },
          ]}
        />
        <section aria-label={words("each-unit")} className="flex flex-col gap-3">
          {units.map((unit) => (
            <Progress
              key={unit.unit}
              label={unit.unit}
              value={unit.translated}
              max={Math.max(unit.keys, 1)}
              readout="ratio"
              tone={unit.translated === 0 && unit.keys > 0 ? "warning" : undefined}
            />
          ))}
        </section>
        <Note tone="info">{words("units-note")}</Note>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
