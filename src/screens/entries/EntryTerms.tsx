"use client";
import { Alert } from "@/components/ui/alert";
import { CardContent } from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { SkeletonText } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { getEntryTerms } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { BlockCard } from "@/lib/pages/block-card";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { DialogForm } from "./DialogForm";
import type { Entry } from "./entries";
import { termFields, termsOf } from "./terms";

/** Every term of the entry, by its vocabulary: those its fields set, and those set by hand. */
export function EntryTerms({ record: { id = "" } }: { record: Entry }) {
  const { offered, reading } = usePage();
  const { words } = reading;
  const { record, error, refetch } = useRecord(offered(getEntryTerms) ? termsOf(id) : undefined);
  return (
    <BlockCard ruled>
      <CardContent className="flex flex-col gap-3">
        {!record ? (
          error ? (
            <ReadFailure error={error} onRetry={() => void refetch()} />
          ) : (
            <SkeletonText lines={2} />
          )
        ) : (
          <>
            {record.terms.length > 0 ? (
              <ItemGroup separated>
                {record.terms.map((term) => (
                  <Item key={term.id}>
                    <ItemContent>
                      <ItemTitle>
                        <bdi>{term.displayName}</bdi>
                      </ItemTitle>
                      <ItemDescription>
                        <bdi>{term.taxonomy.name}</bdi>
                      </ItemDescription>
                    </ItemContent>
                    {!term.isActive && (
                      <ItemActions>
                        <StatusChip tone="neutral">{words("retired-term")}</StatusChip>
                      </ItemActions>
                    )}
                  </Item>
                ))}
              </ItemGroup>
            ) : (
              !record.hasWithheld && (
                <p className="text-theme-sm text-foreground-muted">{words("no-terms")}</p>
              )
            )}
            {record.hasWithheld && (
              <p className="text-theme-sm text-foreground-muted">{words("terms-withheld-list")}</p>
            )}
          </>
        )}
      </CardContent>
    </BlockCard>
  );
}

/** The whole set at once: what is saved takes the place of what the entry has. */
export function TermsDialog({ record, onClose }: CustomDialogProps) {
  const { words } = usePage().reading;
  const { id = "" } = record as Entry;
  const { record: terms, error, refetch } = useRecord(termsOf(id));
  return (
    <DialogForm
      id="terms"
      bindings={termFields}
      about={terms}
      initial={terms && { termIds: terms.termIds }}
      ready={terms !== undefined}
      request={({ termIds }) => ({
        params: { id },
        body: {
          termIds: Array.isArray(termIds) ? termIds.map(String) : [],
        } satisfies Body<"setEntryTerms">,
      })}
      onClose={onClose}
    >
      {terms?.hasWithheld && (
        <Alert
          variant="warning"
          title={words("terms-withheld-title")}
          message={words("terms-withheld")}
        />
      )}
      {!terms &&
        (error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonText lines={3} />
        ))}
    </DialogForm>
  );
}
