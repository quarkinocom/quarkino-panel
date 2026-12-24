"use client";

import dynamic from "next/dynamic";

import { CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FactList } from "@/components/ui/fact-list";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import { same, shownValue } from "./content";
import { inheritance, type Entry } from "./entries";
import { useKnown, useTypeFields } from "./useKnown";

const NO_DATA: Record<string, unknown> = {};

/**
 * A rich text is read as it was written — headings, lists, pictures — and
 * through the sanitiser, which needs the browser, so it is drawn on the client
 * and only on a page that has one.
 */
const RichTextView = dynamic(() => import("@/components/fields/RichTextView"), {
  ssr: false,
  loading: () => <Skeleton className="rounded-control h-20 w-full" />,
});

/** What is written in the entry's own fields, whatever its type has. */
export function EntryValues({ record: entry }: { record: Entry }) {
  const { reading } = usePage();
  const { words } = reading;
  const { fields, error, refetch } = useTypeFields(entry.contentTypeId);
  const data = entry.data ?? NO_DATA;
  const known = useKnown(fields, data);

  if (error && !fields) return <ReadFailure error={error} onRetry={refetch} />;
  if (!fields || !known) return <SkeletonText lines={6} />;
  return (
    <BlockCard>
      <CardContent>
        <FactList
          items={[
            { id: "entry-title", label: words("title"), value: entry.title },
            { id: "entry-slug", label: words("slug"), value: entry.slug },
            ...fields.map((field) => {
              const raw = data[field.key];
              const shown = shownValue(field, raw, reading, known);
              return {
                id: field.key,
                label: field.label,
                value:
                  field.type === "RICHTEXT" && shown && typeof raw === "string" ? (
                    <RichTextView html={raw} />
                  ) : (
                    shown
                  ),
              };
            }),
          ].map((fact) => ({ ...fact, missingReason: words("empty") }))}
        />
      </CardContent>
    </BlockCard>
  );
}

/** The fields the entry leaves to the page above it. */
export function InheritedValues({ record: entry }: { record: Entry }) {
  const { reading } = usePage();
  const { words } = reading;
  const { fields = [] } = useTypeFields(entry.contentTypeId);
  const { record, error, refetch } = useRecord(inheritance);

  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={3} />
    );
  }
  const { own = {}, inherited = {} } = record;
  const from = Object.entries(inherited).filter(
    ([key, value]) => own[key] === undefined && !same(value, undefined),
  );
  if (from.length === 0) return <EmptyState title={words("nothing-inherited")} action={null} />;
  return (
    <BlockCard>
      <CardContent>
        <FactList
          items={from.map(([key, value]) => {
            const field = fields.find((one) => one.key === key);
            return {
              id: key,
              label: field?.label ?? key,
              value: shownValue(field, value, reading),
              missingReason: words("empty"),
            };
          })}
        />
      </CardContent>
    </BlockCard>
  );
}
