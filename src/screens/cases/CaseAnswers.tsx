"use client";
import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { SkeletonText } from "@/components/ui/skeleton";
import { getContentType, listForms } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatList } from "@/lib/format";
import { BlockCard } from "@/lib/pages/block-card";
import type { Reading, RecordSource } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

type Case = Answer<"getCase">;
type Form = Row<"listForms", "forms">;

/** The form a case's type asks, by its slug: nothing else on the case names it. */
const slugOf = (contentTypeId: string): RecordSource<string> => ({
  operation: getContentType,
  params: () => ({ id: contentTypeId }),
  pick: ({ contentType }: Answer<"getContentType">) => {
    const own = (contentType?.config as { case?: { formSlug?: unknown } } | undefined)?.case;
    return typeof own?.formSlug === "string" ? own.formSlug : "";
  },
});

const forms: RecordSource<readonly Form[]> = {
  operation: listForms,
  query: () => ({ pageSize: "100" }),
  pick: (answer: Answer<"listForms">) => answer.forms,
};

/** An answer as text, whatever the form's field keeps: a list's parts, an address's lines. */
function said(value: unknown, reading: Reading): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return reading.words(value ? "yes" : "no");
  if (typeof value !== "object") return String(value);
  const parts = Object.values(value).map((part) => said(part, reading));
  return formatList(parts.filter(Boolean), { locale: reading.locale });
}

/**
 * What the applicant answered. The case keeps the answers by the form's keys, so
 * the names come from the form where this role may read it, and the keys stand
 * where it may not, which the page then says.
 */
export function CaseAnswers({ record }: { record: Case }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const answers = Object.entries((record.data ?? {}) as Record<string, unknown>);
  const readable =
    answers.length > 0 &&
    Boolean(record.contentTypeId) &&
    offered(getContentType) &&
    offered(listForms);
  const type = useRecord(readable ? slugOf(record.contentTypeId!) : undefined);
  const all = useRecord(readable && type.record ? forms : undefined);
  const waiting =
    readable &&
    !type.error &&
    (type.record === undefined || (type.record && !all.record && !all.error));
  const names = new Map(
    all.record
      ?.find(({ slug }) => slug === type.record)
      ?.fields?.map(({ key, label }) => [key, label] as const),
  );

  return (
    <BlockCard>
      <CardContent className="flex flex-col gap-4">
        {answers.length === 0 ? (
          <p className="text-theme-sm text-foreground-muted">{words("no-answers")}</p>
        ) : waiting ? (
          <SkeletonText lines={3} />
        ) : (
          <>
            {names.size === 0 && (
              <Note tone="info">
                <strong className="mb-1 block">{words("keys-title")}</strong>
                {words("keys-body")}
              </Note>
            )}
            <FactList
              items={answers.map(([key, value]) => ({
                id: key,
                label: names.get(key) ?? key,
                value: said(value, reading) || undefined,
                missingReason: words("no-answer"),
              }))}
            />
          </>
        )}
      </CardContent>
    </BlockCard>
  );
}
