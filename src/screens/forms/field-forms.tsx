"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { SkeletonText } from "@/components/ui/skeleton";
import { getForm, listFormFieldForms } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

export type Usage = Answer<"listFormFieldForms">;

/** The forms of this organisation that carry the question. */
export const usageOf = (id: string): RecordSource<Usage> => ({
  operation: listFormFieldForms,
  params: () => ({ id }),
});

const STATUS_WORD: Record<string, string> = {
  PUBLISHED: "published",
  DISABLED: "disabled",
  DRAFT: "draft",
};

/** Those forms, each led to where this role may open one. */
export function UsageRows({ usage: { forms, total } }: { usage: Usage }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  return (
    <>
      <ul className="mt-1.5 space-y-1">
        {forms.map((form) => (
          <li key={form.id} className="flex flex-wrap items-baseline gap-x-2">
            {offered(getForm) ? (
              <Link
                href={`/engagement/forms/${encodeURIComponent(form.id)}`}
                className="focus-visible:outline-ring rounded-mark font-medium underline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {form.title}
              </Link>
            ) : (
              <span className="font-medium">{form.title}</span>
            )}
            <span className="text-theme-xs text-foreground-subtle">
              {STATUS_WORD[form.status] ? words(STATUS_WORD[form.status]!) : form.status}
              {form.required && ` · ${words("required-here")}`}
            </span>
          </li>
        ))}
      </ul>
      {total > forms.length && (
        <p className="text-foreground-subtle mt-1.5">
          {words("used-in-more", { count: total - forms.length })}
        </p>
      )}
    </>
  );
}

/** Which forms a question is in, before it is changed for all of them. */
export function FieldFormsDialog({ record, onClose }: CustomDialogProps) {
  const field = record as { id: string; label: string };
  const { config, reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const { record: usage, error, refetch } = useRecord(usageOf(field.id));
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.fieldForms!} values={{ name: field.label }} />
      <ModalBody scroll className="flex flex-col gap-4">
        <Note tone="info">{words("own-forms-only")}</Note>
        {error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : !usage ? (
          <SkeletonText lines={3} />
        ) : (
          <div className="text-theme-sm text-foreground">
            <p>
              {usage.total === 0 ? words("used-in-none") : words("used-in", { total: usage.total })}
            </p>
            {usage.total > 0 && <UsageRows usage={usage} />}
          </div>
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
