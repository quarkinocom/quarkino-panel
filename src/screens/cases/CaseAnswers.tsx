"use client";
import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { SkeletonText } from "@/components/ui/skeleton";
import { listForms } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Row } from "@/lib/api/shapes";
import { formatList } from "@/lib/format";
import { BlockCard } from "@/lib/pages/block-card";
import type { Reading, RecordSource } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

type Case = Answer<"getCase">;
type Form = Row<"listForms", "forms">;

/** The form the case's type has today, with its questions. */
const formOf = (slug: string): RecordSource<Form | null> => ({
  operation: listForms,
  query: () => ({ slug, pageSize: "1" }),
  pick: (answer: Answer<"listForms">) => answer.forms[0] ?? null,
});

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
  const slug = offered(listForms) && answers.length > 0 ? record.form?.slug : undefined;
  const form = useRecord(slug ? formOf(slug) : undefined);
  const waiting = slug !== undefined && form.record === undefined && !form.error;
  const names = new Map(form.record?.fields?.map(({ key, label }) => [key, label] as const));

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
