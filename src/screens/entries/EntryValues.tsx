"use client";

import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FactList } from "@/components/ui/fact-list";
import { SkeletonText } from "@/components/ui/skeleton";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { same, shownValue } from "./content";
import { inheritance, type Entry } from "./entries";
import { useKnown, useTypeFields } from "./useKnown";

const NO_DATA: Record<string, unknown> = {};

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
    <Card>
      <CardContent>
        <FactList
          items={[
            { id: "entry-title", label: words("title"), value: entry.title },
            { id: "entry-slug", label: words("slug"), value: entry.slug },
            ...fields.map((field) => ({
              id: field.key,
              label: field.label,
              value: shownValue(field, data[field.key], reading, known),
            })),
          ].map((fact) => ({ ...fact, missingReason: words("empty") }))}
        />
      </CardContent>
    </Card>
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
    <Card>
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
    </Card>
  );
}
