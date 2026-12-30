"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { Progress } from "@/components/ui/progress";
import { SkeletonText } from "@/components/ui/skeleton";
import { StatusChip } from "@/components/ui/status-chip";
import { Switch } from "@/components/ui/switch";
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
import { useIsMobile } from "@/hooks/useMediaQuery";
import { listMessages, replaceLocales } from "@/lib/api/generated/quarkino-operations";
import { SectionCard } from "@/lib/pages/block-card";
import { ReadFailure } from "@/lib/pages/blocks";
import { PageHeaderChips } from "@/lib/pages/own-heading";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { languageName } from "../entries/entries";
import type { Choosing, Saving } from "./language-dialogs";
import {
  changesIn,
  isOn,
  languages,
  sourceOf,
  withCode,
  type Draft,
  type Language,
} from "./languages";

interface RowProps {
  language: Language;
  fallback: string;
  draft: Draft;
  /** Something was switched and not saved. */
  pending: boolean;
  onSwitch: (on: boolean) => void;
}

/** What a row and a card draw alike, once for each. */
function useParts({ language: one, fallback, draft, pending, onSwitch }: RowProps) {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const helpId = React.useId();
  const name = languageName(one.code, reading);
  const writable = offered(replaceLocales);
  const { keys, translated } = one.catalogueCoverage;
  return {
    about: [words(one.direction), ...(one.code === fallback ? [words("fallback")] : [])].join(
      " · ",
    ),
    coverage: (
      <div className="flex min-w-40 flex-col items-start gap-1">
        <Progress
          className="w-full"
          label={words("coverage")}
          labelHidden
          value={translated}
          max={Math.max(keys, 1)}
          readout="percent"
        />
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-label={`${words("translated", { translated, keys })}. ${words("units-of", { language: name })}`}
          onClick={() => tools.open("units", { language: one, fallback }, name)}
        >
          {words("translated", { translated, keys })}
        </Button>
      </div>
    ),
    standard: one.default ? (
      <StatusChip tone="info">{words("default")}</StatusChip>
    ) : writable ? (
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={`${words("make-default")}: ${name}`}
        onClick={() => tools.open("impact", { code: one.code, pending } satisfies Choosing, name)}
      >
        {words("make-default")}
      </Button>
    ) : null,
    toggle: (
      <div className="flex flex-col gap-1">
        <Switch
          checked={isOn(one, draft)}
          disabled={one.default || !writable}
          aria-label={`${name}: ${words("on")}`}
          aria-describedby={one.default ? helpId : undefined}
          onCheckedChange={onSwitch}
        />
        {one.default && (
          <p id={helpId} className="text-theme-xs text-foreground-muted max-w-60">
            {words("held")}
          </p>
        )}
      </div>
    ),
  };
}

function LanguageRow(props: RowProps) {
  const { reading } = usePage();
  const { language: one } = props;
  const { about, coverage, standard, toggle } = useParts(props);
  return (
    <TableRow>
      <TableHead scope="row">
        <span className="block" lang={one.code} dir={one.direction}>
          {one.nativeName}
        </span>
        <span className="text-theme-xs text-foreground-muted block font-normal">{about}</span>
      </TableHead>
      <TableCell>
        <bdi className="font-mono">{one.code}</bdi>
      </TableCell>
      <TableCell>{sourceOf(one, reading)}</TableCell>
      <TableCell>{coverage}</TableCell>
      <TableCell>{standard}</TableCell>
      <TableCell>{toggle}</TableCell>
    </TableRow>
  );
}

function LanguageCard(props: RowProps) {
  const { reading } = usePage();
  const { language: one } = props;
  const { about, coverage, standard, toggle } = useParts(props);
  return (
    <Item className="flex-wrap">
      <ItemContent>
        <ItemTitle>
          <bdi lang={one.code}>{one.nativeName}</bdi>
        </ItemTitle>
        <ItemDescription>
          <bdi>{one.code}</bdi> · {about} · {sourceOf(one, reading)}
        </ItemDescription>
        {coverage}
      </ItemContent>
      <ItemActions className="flex-wrap">
        {standard}
        {toggle}
      </ItemActions>
    </Item>
  );
}

const COLUMNS = ["language", "code", "source", "coverage", "default", "on"];

/** Which languages the instance answers in. The switches wait for one save. */
export function LanguagesPage() {
  const { offered, reading, tools } = usePage();
  const { words } = reading;
  const phone = useIsMobile();
  const { record, error, refetch } = useRecord(languages);
  const [draft, setDraft] = React.useState<Draft>({});

  if (error && !record) return <ReadFailure error={error} onRetry={() => void refetch()} />;
  if (!record) return <SkeletonText lines={8} />;

  const changes = changesIn(record, draft);
  const rows: RowProps[] = record.locales.map((language) => ({
    language,
    fallback: record.fallback,
    draft,
    pending: changes.length > 0,
    onSwitch: (on) => setDraft({ ...draft, [language.code]: on }),
  }));
  return (
    <div className="flex flex-col gap-4">
      <PageHeaderChips>
        <StatusChip tone="success">
          {words("on-count", { count: record.enabled.length })}
        </StatusChip>
        <StatusChip tone="info">
          {words("default-is", { language: withCode(record.default, reading) })}
        </StatusChip>
      </PageHeaderChips>
      <Note tone="info">{words("about")}</Note>
      <SectionCard
        title={words("known")}
        note={words("coverage-note", { fallback: withCode(record.fallback, reading) })}
        flush
      >
        {phone ? (
          <ItemGroup separated aria-label={words("known")} className="px-4">
            {rows.map((row) => (
              <LanguageCard key={row.language.code} {...row} />
            ))}
          </ItemGroup>
        ) : (
          <TableScroll label={words("known")} pinFirstColumn>
            <Table>
              <TableCaption visuallyHidden>{words("known")}</TableCaption>
              <TableHeader>
                <TableRow>
                  {COLUMNS.map((column) => (
                    <TableHead key={column}>{words(column)}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <LanguageRow key={row.language.code} {...row} />
                ))}
              </TableBody>
            </Table>
          </TableScroll>
        )}
      </SectionCard>
      {offered(replaceLocales) && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          {changes.length > 0 && (
            <>
              <p role="status" className="text-theme-sm text-foreground-muted">
                {words("unsaved", { count: changes.length })}
              </p>
              <Button type="button" variant="outline" onClick={() => setDraft({})}>
                {words("discard")}
              </Button>
            </>
          )}
          <Button
            type="button"
            disabled={changes.length === 0}
            onClick={() =>
              tools.open("save", { draft, onSaved: () => setDraft({}) } satisfies Saving)
            }
          >
            {words("save")}
          </Button>
        </div>
      )}
      <SectionCard title={words("need-another")}>
        <ItemGroup separated>
          <Item>
            <ItemContent>
              <ItemTitle>{words("unknown-title")}</ItemTitle>
              <ItemDescription>{words("unknown-body")}</ItemDescription>
            </ItemContent>
          </Item>
          <Item>
            <ItemContent>
              <ItemTitle>{words("sentences-title")}</ItemTitle>
              <ItemDescription>{words("sentences-body")}</ItemDescription>
            </ItemContent>
            {offered(listMessages) && (
              <ItemActions>
                <Button asChild size="sm" variant="outline">
                  <Link href="/system/messages">{words("open-messages")}</Link>
                </Button>
              </ItemActions>
            )}
          </Item>
        </ItemGroup>
      </SectionCard>
    </div>
  );
}
