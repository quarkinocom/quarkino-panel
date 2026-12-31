"use client";
import { useQueries } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import type { AppError } from "@/lib/api/app-error";
import {
  getLocaleDefaultImpact,
  getTranslationCoverage,
  getTranslationMemorySavings,
  listTranslationReviews,
} from "@/lib/api/generated/quarkino-operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import type { Answer } from "@/lib/api/shapes";
import { formatPercent, identifierProps } from "@/lib/format";
import type { RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { resourceOf, usePage, useRecord } from "@/lib/pages/PageProvider";

import { Figure, ReadFigure } from "./figures";
import { LastRun } from "./LastRun";
import {
  allowedKinds,
  type Coverage,
  fieldName,
  kindName,
  languageName,
  languagesOn,
  number,
  savedWords,
  savings,
  type Translatables,
} from "./translation";

/** How many of a kind's incomplete records are named. The figures count them all. */
const NAMED = 100;

interface KindState {
  kind: string;
  report?: Coverage;
  error: AppError | null;
  retry: () => void;
}

/** One request for each kind: the contract answers one of them, in one language. */
function useCoverage(kinds: readonly string[], language: string): KindState[] {
  const { config } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  const resource = resourceOf(config, getTranslationCoverage);
  const answers = useQueries({
    queries: kinds.map((kind) => ({
      queryKey: queryKeys.detail(root, resource, `${kind}:${language}`),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api.request<Coverage>({
          method: "GET",
          path: getTranslationCoverage.path,
          query: { entityType: kind, locale: language, limit: String(NAMED) },
          signal,
        }),
    })),
  });
  return kinds.map((kind, index) => {
    const { data, error, refetch } = answers[index]!;
    return {
      kind,
      report: data,
      error: data ? null : (error as AppError | null),
      retry: () => void refetch(),
    };
  });
}

const waiting: RecordSource<{ total: number }> = {
  operation: listTranslationReviews,
  query: () => ({ pageSize: "1" }),
};

const missingIn = ({ total, translated }: Coverage) => total - translated;

/** The kinds are read first: one this operator may not translate is not asked about. */
export function CoveragePage() {
  const { reading } = usePage();
  const { record, error, refetch } = useRecord(allowedKinds);
  if (!record)
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={6} />
    );
  const kinds = record
    .filter(({ translatedAs }) => translatedAs === "fields")
    .map(({ entityType }) => entityType);
  if (kinds.length === 0)
    return (
      <EmptyState
        title={reading.words("nothing-readable")}
        description={reading.words("nothing-readable-body")}
        action={null}
      />
    );
  return <CoverageOf kinds={kinds} types={record} />;
}

function CoverageOf({ kinds, types }: { kinds: readonly string[]; types: Translatables }) {
  const { offered, reading, tools } = usePage();
  const { words, locale } = reading;
  const search = useSearchParams();
  const asked = search.get("language");
  const on = useRecord(languagesOn).record ?? [];
  // The one records are written in is where words come from, so another opens first.
  const language = (
    on.find(({ code }) => code === asked) ??
    on.find((one) => !one.default) ??
    on[0] ?? { code: locale }
  ).code;
  const states = useCoverage(kinds, language);

  // A kind this instance does not have is not a kind of it.
  const here = states.filter(({ error }) => error?.status !== 404);
  const reports = here.flatMap(({ report }) => report ?? []);
  const loading = here.some(({ report, error }) => !report && !error);
  const total = reports.reduce((sum, report) => sum + report.total, 0);
  const translated = reports.reduce((sum, report) => sum + report.translated, 0);
  const notEnabled = here.some(({ error }) => error?.key === "locale.not_enabled");

  const wanted = search.get("kind");
  const open =
    (wanted && here.find(({ kind, report }) => kind === wanted && report)) ||
    here.find(({ report }) => report && missingIn(report) > 0);
  const addressOf = (next: { language?: string; kind?: string }) =>
    `?${new URLSearchParams({ language, ...(open && { kind: open.kind }), ...next })}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {offered(listTranslationReviews) && (
          <ReadFigure label={words("awaiting")} source={waiting}>
            {(record) => number(record.total, reading)}
          </ReadFigure>
        )}
        <Figure label={words("covered", { language: languageName(language, reading) })}>
          {loading ? (
            <Skeleton className="h-8 w-28" />
          ) : (
            <span className="text-title-sm text-foreground font-semibold">
              {total > 0 ? formatPercent(translated / total, { locale }) : words("no-records")}
            </span>
          )}
        </Figure>
        <LastRun />
        {offered(getTranslationMemorySavings) && (
          <ReadFigure label={words("saved-30")} source={savings}>
            {(record) => <bdi>{savedWords(record, reading)}</bdi>}
          </ReadFigure>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <nav aria-label={words("language")} className="flex flex-wrap gap-2">
          {on.map(({ code: one }) => (
            <Button key={one} asChild size="sm" variant={one === language ? "primary" : "outline"}>
              <Link
                href={addressOf({ language: one })}
                replace
                scroll={false}
                aria-current={one === language ? "true" : undefined}
              >
                {languageName(one, reading)}
              </Link>
            </Button>
          ))}
        </nav>
        <p className="text-theme-sm text-foreground-muted">{words("default-language")}</p>
      </div>

      {notEnabled ? (
        <EmptyState
          title={words("not-enabled")}
          description={words("not-enabled-body")}
          action={null}
        />
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-12">
          <Card className="min-w-0 xl:col-span-7">
            <CardHeader>
              <CardTitle>{words("kinds")}</CardTitle>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => tools.open("kinds", types)}
              >
                {words("kinds-open")}
              </Button>
            </CardHeader>
            <TableScroll label={words("kinds")}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{words("kind-column")}</TableHead>
                    <TableHead>{words("covered-column")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {offered(getLocaleDefaultImpact) &&
                    types.some(({ entityType }) => entityType === "entry") && (
                      <EntriesRow key={language} language={language} />
                    )}
                  {here.map((state) => (
                    <KindRow
                      key={state.kind}
                      state={state}
                      open={state.kind === open?.kind}
                      href={addressOf({ kind: state.kind })}
                    />
                  ))}
                </TableBody>
              </Table>
            </TableScroll>
          </Card>
          <div className="min-w-0 xl:col-span-5">
            {open?.report ? (
              <Gaps report={open.report} kind={open.kind} language={language} />
            ) : (
              loading && <SkeletonText lines={5} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Entries are counted by their groups, and only when asked: it reads every one of them. */
function EntriesRow({ language }: { language: string }) {
  const { reading } = usePage();
  const { words } = reading;
  const [asked, setAsked] = React.useState(false);
  const { record, error, refetch } = useRecord<Answer<"getLocaleDefaultImpact">>(
    asked ? { operation: getLocaleDefaultImpact, query: () => ({ default: language }) } : undefined,
  );
  const figure = () => {
    if (!asked)
      return (
        <Button type="button" size="sm" variant="outline" onClick={() => setAsked(true)}>
          {words("count-entries")}
        </Button>
      );
    if (error) return <ReadFailure error={error} onRetry={() => void refetch()} />;
    if (!record) return <Skeleton className="h-4 w-24" />;
    const counted = record.types.find(({ entityType }) => entityType === "entry");
    const { groups = null, withoutLocale = null } = counted ?? {};
    if (groups === null || withoutLocale === null) return words("not-counted");
    return words("entries-part", {
      done: groups - withoutLocale,
      total: groups,
      without: withoutLocale,
      language: languageName(language, reading),
    });
  };
  return (
    <TableRow>
      <TableHead scope="row">
        <span className="text-foreground font-medium">{words("entries")}</span>
      </TableHead>
      <TableCell>{figure()}</TableCell>
    </TableRow>
  );
}

function KindRow({ state, open, href }: { state: KindState; open: boolean; href: string }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const { kind, report, error, retry } = state;

  const figure = () => {
    if (error?.status === 403) return words("no-access");
    if (error) return <ReadFailure error={error} onRetry={retry} />;
    if (!report) return <Skeleton className="h-4 w-24" />;
    if (report.total === 0) return words("no-records");
    return words("part", {
      done: report.translated,
      total: report.total,
      share: formatPercent(report.translated / report.total, { locale }),
    });
  };
  return (
    <TableRow data-state={open ? "selected" : undefined}>
      <TableHead scope="row">
        <span className="flex flex-col items-start">
          {report ? (
            <Link
              href={href}
              replace
              scroll={false}
              aria-current={open ? "true" : undefined}
              className="text-foreground focus-visible:outline-ring rounded-mark font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {kindName(kind, reading)}
            </Link>
          ) : (
            <span className="text-foreground font-medium">{kindName(kind, reading)}</span>
          )}
        </span>
      </TableHead>
      <TableCell>{figure()}</TableCell>
    </TableRow>
  );
}

/** The records of one kind that miss something, by name where the server gives one. */
function Gaps({ report, kind, language }: { report: Coverage; kind: string; language: string }) {
  const { reading, viewHref } = usePage();
  const { words } = reading;
  const title = words("without", {
    kind: kindName(kind, reading),
    language: languageName(language, reading),
  });
  const identifier = identifierProps();
  const incomplete = missingIn(report);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      {report.missing.length === 0 ? (
        <CardContent>
          <p className="text-theme-sm text-foreground-muted">{words("complete")}</p>
        </CardContent>
      ) : (
        <>
          <TableScroll label={title}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{words("record")}</TableHead>
                  <TableHead>{words("empty-fields")}</TableHead>
                  <TableHead>
                    <span className="sr-only">{words("translate")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.missing.map(({ id, name, missingFields }) => (
                  <TableRow key={id}>
                    <TableHead scope="row">
                      {name && <bdi className="text-foreground block font-medium">{name}</bdi>}
                      <span dir={identifier.dir} className={identifier.className}>
                        {id}
                      </span>
                    </TableHead>
                    <TableCell>
                      {missingFields.map((field) => fieldName(field, reading)).join(" · ")}
                    </TableCell>
                    <TableCell>
                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={`${viewHref("record", { entityType: kind, id })}?${new URLSearchParams({ language })}`}
                          aria-label={`${words("translate")}: ${name ?? id}`}
                        >
                          {words("translate")}
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableScroll>
          {incomplete > report.missing.length && (
            <CardContent>
              <p className="text-theme-sm text-foreground-muted">
                {words("first-of", { shown: report.missing.length, total: incomplete })}
              </p>
            </CardContent>
          )}
        </>
      )}
    </Card>
  );
}
