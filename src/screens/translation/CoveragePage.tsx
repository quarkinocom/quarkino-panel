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
import { locales } from "@/i18n/config";
import { cn } from "@/lib/cn";
import type { AppError } from "@/lib/api/app-error";
import {
  getTranslationCoverage,
  getTranslationMemorySavings,
  listCampaigns,
  listContentTypes,
  listCoupons,
  listCurrencies,
  listForms,
  listProfileFields,
  listSpecForms,
  listTaxonomies,
  listTranslationReviews,
} from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import type { Operation } from "@/lib/api/operations";
import { queryKeys } from "@/lib/api/query-keys";
import { useApi, useList } from "@/lib/api/react/hooks";
import { useKeyRoot } from "@/lib/api/react/useKeyRoot";
import { formatPercent, identifierProps } from "@/lib/format";
import type { RecordSource } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { resourceOf, usePage } from "@/lib/pages/PageProvider";

import { Figure, ReadFigure } from "./figures";
import { LastRun } from "./LastRun";
import {
  fieldName,
  isKind,
  KINDS,
  languageName,
  savedWords,
  number,
  savings,
  type Coverage,
  type Kind,
} from "./translation";

/** How many of a kind's incomplete records are named. The figures count them all. */
const NAMED = 100;

interface KindState {
  kind: Kind;
  report?: Coverage;
  error: AppError | null;
  retry: () => void;
}

/** One request for each kind: the contract answers one of them, in one language. */
function useCoverage(language: string): KindState[] {
  const { config } = usePage();
  const api = useApi();
  const root = useKeyRoot();
  const resource = resourceOf(config, getTranslationCoverage);
  const answers = useQueries({
    queries: KINDS.map((kind) => ({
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
  return KINDS.map((kind, index) => {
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

export function CoveragePage() {
  const { offered, reading } = usePage();
  const { words, locale } = reading;
  const search = useSearchParams();
  const asked = search.get("language");
  // The panel's own languages: no request says which the instance has enabled.
  const language =
    locales.find((one) => one === asked) ?? locales.find((one) => one !== locale) ?? locales[0];
  const states = useCoverage(language);

  // A kind this instance does not have is not a kind of it.
  const here = states.filter(({ error }) => error?.status !== 404);
  const reports = here.flatMap(({ report }) => report ?? []);
  const loading = here.some(({ report, error }) => !report && !error);
  const total = reports.reduce((sum, report) => sum + report.total, 0);
  const translated = reports.reduce((sum, report) => sum + report.translated, 0);
  const notEnabled = here.some(({ error }) => error?.key === "locale.not_enabled");

  const wanted = search.get("kind");
  const open =
    (isKind(wanted) && here.find(({ kind, report }) => kind === wanted && report)) ||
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
          {locales.map((one) => (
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
      ) : !loading && here.every(({ error }) => error?.status === 403) ? (
        <EmptyState
          title={words("nothing-readable")}
          description={words("nothing-readable-body")}
          action={null}
        />
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-12">
          <Card className="min-w-0 xl:col-span-7">
            <CardHeader>
              <CardTitle>{words("kinds")}</CardTitle>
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

function KindRow({ state, open, href }: { state: KindState; open: boolean; href: string }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const { kind, report, error, retry } = state;
  const identifier = identifierProps();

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
              {words(`kind.${kind}`)}
            </Link>
          ) : (
            <span className="text-foreground font-medium">{words(`kind.${kind}`)}</span>
          )}
          <span
            dir={identifier.dir}
            className={cn("text-theme-xs text-foreground-muted", identifier.className)}
          >
            {kind}
          </span>
        </span>
      </TableHead>
      <TableCell>{figure()}</TableCell>
    </TableRow>
  );
}

/**
 * Where the records of a kind are listed, for the kinds that have a list of their own. The
 * coverage answer names a record by its id alone; another kind keeps showing the id.
 */
const LISTED: Partial<Record<Kind, Operation>> = {
  contentType: listContentTypes,
  taxonomy: listTaxonomies,
  specForm: listSpecForms,
  form: listForms,
  coupon: listCoupons,
  campaign: listCampaigns,
  currency: listCurrencies,
  profileField: listProfileFields,
};

/** The fields a record is called by, in the order they are tried. */
const NAME_FIELDS = ["name", "title", "label", "code", "key"] as const;

export function nameOf(row: unknown): string | null {
  if (typeof row !== "object" || row === null) return null;
  for (const field of NAME_FIELDS) {
    const value: unknown = Reflect.get(row, field);
    if (typeof value === "string" && value.trim()) return value;
  }
  return null;
}

const NAMING_QUERY = emptyListQuery(100);

/** Each record's name by its id, read from the kind's own list where this role may read it. */
function useNames(kind: Kind): ReadonlyMap<string, string> {
  const { config, offered } = usePage();
  const operation = LISTED[kind];
  const readable = operation !== undefined && operation.list !== undefined && offered(operation);
  // A hook is called either way; one that is not readable is never asked.
  const listed = operation ?? listContentTypes;
  const { data } = useList<unknown>(
    resourceOf(config, listed),
    listed.path,
    listed.list ?? listContentTypes.list,
    NAMING_QUERY,
    { enabled: readable },
  );
  return React.useMemo(() => {
    const names = new Map<string, string>();
    for (const row of data?.items ?? []) {
      const id: unknown = typeof row === "object" && row !== null ? Reflect.get(row, "id") : null;
      const name = nameOf(row);
      if (typeof id === "string" && name) names.set(id, name);
    }
    return names;
  }, [data]);
}

/** The records of one kind that miss something, by name where the kind's list says it. */
function Gaps({ report, kind, language }: { report: Coverage; kind: Kind; language: string }) {
  const { reading, viewHref } = usePage();
  const { words } = reading;
  const title = words("without", {
    kind: words(`kind.${kind}`),
    language: languageName(language, reading),
  });
  const identifier = identifierProps();
  const incomplete = missingIn(report);
  const names = useNames(kind);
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
                {report.missing.map(({ id, missingFields }) => (
                  <TableRow key={id}>
                    <TableHead scope="row">
                      {names.has(id) ? (
                        <bdi className="text-foreground font-medium">{names.get(id)}</bdi>
                      ) : (
                        <span dir={identifier.dir} className={identifier.className}>
                          {id}
                        </span>
                      )}
                    </TableHead>
                    <TableCell>
                      {missingFields.map((field) => fieldName(field, reading)).join(" · ")}
                    </TableCell>
                    <TableCell>
                      <Button asChild size="sm" variant="outline">
                        <Link
                          href={`${viewHref("record", { entityType: kind, id })}?${new URLSearchParams({ language })}`}
                          aria-label={`${words("translate")}: ${names.get(id) ?? id}`}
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
