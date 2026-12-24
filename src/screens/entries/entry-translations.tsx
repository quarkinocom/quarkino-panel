"use client";

import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { SkeletonText } from "@/components/ui/skeleton";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { PageIcon } from "@/lib/pages/icons";
import { useKept } from "@/lib/pages/kept";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { formatList } from "@/lib/format";
import { BlockCard } from "@/lib/pages/block-card";

import {
  coverage,
  coverageChip,
  jobChip,
  jobOf,
  languageName,
  lastJobKey,
  moment,
  type Entry,
} from "./entries";

const NO_CHIP: never[] = [];

/** How far each language is behind the one the entry was written in. */
export function CoverageList() {
  const { reading } = usePage();
  const { words, locale } = reading;
  const { record, error, refetch } = useRecord(coverage);
  if (!record) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={3} />
    );
  }
  const others = record.locales ?? [];
  if (others.length === 0) return <EmptyState title={words("no-languages")} action={null} />;

  return (
    <BlockCard ruled>
      <CardContent>
        <ItemGroup separated>
          {others.map(({ locale: code = "", state, staleFields = [], humanAuthored }) => {
            const chip = coverageChip(state, reading);
            return (
              <Item key={code} className="flex-wrap">
                <ItemMedia variant="icon">
                  <PageIcon name="languages" />
                </ItemMedia>
                <ItemContent className="min-w-40">
                  <ItemTitle>{languageName(code, reading)}</ItemTitle>
                  <ItemDescription>
                    {state === "missing"
                      ? words("not-made")
                      : staleFields.length > 0
                        ? words("behind", { fields: formatList(staleFields, { locale }) })
                        : words(humanAuthored ? "by-a-person" : "by-a-machine")}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Chips chips={chip ? [chip] : NO_CHIP} />
                </ItemActions>
              </Item>
            );
          })}
        </ItemGroup>
      </CardContent>
    </BlockCard>
  );
}

/** The translation this browser last started. No request lists them. */
export function LastJob({ record: entry }: { record: Entry }) {
  const { reading, tools } = usePage();
  const { words } = reading;
  const [jobId] = useKept(lastJobKey(entry.id!));
  const { record: job, error, refetch } = useRecord(jobId ? jobOf(entry.id!, jobId) : undefined);

  // One the server no longer knows is as good as none.
  if (!jobId || error?.status === 404) {
    return <EmptyState title={words("no-job")} action={null} />;
  }
  if (!job) {
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={2} />
    );
  }
  const chip = jobChip(job.status, reading);
  const languages = (job.targetLocales ?? []).map((code) => languageName(code, reading));
  return (
    <BlockCard>
      <CardContent>
        <Item className="flex-wrap">
          <ItemMedia variant="icon">
            <PageIcon name="sparkles" />
          </ItemMedia>
          <ItemContent className="min-w-40">
            <ItemTitle>
              {words("job-into", { languages: formatList(languages, { locale: reading.locale }) })}
            </ItemTitle>
            <ItemDescription>{moment(job.createdAt, reading)}</ItemDescription>
          </ItemContent>
          <ItemActions>
            <Chips chips={chip ? [chip] : NO_CHIP} />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => tools.open("job", entry)}
            >
              {words("job-open")}
            </Button>
          </ItemActions>
        </Item>
      </CardContent>
    </BlockCard>
  );
}
