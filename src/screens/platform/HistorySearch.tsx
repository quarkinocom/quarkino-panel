"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Pagination } from "@/components/ui/pagination";
import { RelativeTime } from "@/components/ui/relative-time";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { restoreHistoryValue, searchChangeHistory } from "@/lib/api/generated/quarkino-operations";
import { pageCount } from "@/lib/api/list-query";
import { useApi } from "@/lib/api/react/hooks";
import type { Answer, Body } from "@/lib/api/shapes";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage } from "@/lib/pages/PageProvider";

import { restorable, TRACKED, typeName } from "./records";
import { Value } from "./Value";

type Asked = Pick<Body<"searchChangeHistory">, "targetType" | "field" | "value">;
const PAGE = 20;

/** Who set a field to a value. Asked for with a button: the server writes every search down. */
export function HistorySearch() {
  const { offered, reading, tools, viewHref } = usePage();
  const { words, locale } = reading;
  const api = useApi();
  const [draft, setDraft] = React.useState<Asked>({
    targetType: TRACKED[0]!,
    field: "",
    value: "",
  });
  const [asked, setAsked] = React.useState<Asked | null>(null);
  const [found, setFound] = React.useState<Answer<"searchChangeHistory"> | null>(null);
  const [error, setError] = React.useState<AppError | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [short, setShort] = React.useState(false);
  const change = (part: Partial<Asked>) => setDraft((current) => ({ ...current, ...part }));

  const search = async (next: Asked, page: number) => {
    setBusy(true);
    setAsked(next);
    setError(null);
    try {
      setFound(
        await api.request<Answer<"searchChangeHistory">>({
          method: searchChangeHistory.method,
          path: searchChangeHistory.path,
          body: { ...next, locale, page, pageSize: PAGE } satisfies Body<"searchChangeHistory">,
        }),
      );
    } catch (failure) {
      if (!isAppError(failure)) throw failure;
      setFound(null);
      setError(failure);
    } finally {
      setBusy(false);
    }
  };

  if (!offered(searchChangeHistory)) return <ErrorState kind="forbidden" />;

  const answer = () => {
    if (error && asked) {
      return <ReadFailure error={error} onRetry={() => void search(asked, 1)} />;
    }
    if (!found || !asked) return null;
    const pages = pageCount(found.total, found.pageSize);
    if (found.hits.length === 0) {
      return (
        <EmptyState
          title={words("none-found")}
          description={words("none-found-body")}
          action={
            <Button type="button" size="sm" variant="outline" onClick={() => void search(asked, 1)}>
              {words("refresh")}
            </Button>
          }
        />
      );
    }
    return (
      <>
        <p className="text-theme-sm text-foreground-muted">
          {words("found", { count: found.total })}
        </p>
        <TableScroll label={words("history")}>
          <Table aria-label={words("history")}>
            <TableHeader>
              <TableRow>
                {["record", "field", "from", "new-value", "by", "when"].map((name) => (
                  <TableHead key={name}>{words(name)}</TableHead>
                ))}
                <TableHead>
                  <span className="sr-only">{words("restore")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {found.hits.map((hit) => {
                const { targetType, targetId } = hit;
                const back = restorable(hit, hit, undefined, reading);
                const state = { recorded: hit.valuesRecorded, truncated: hit.truncated };
                return (
                  <TableRow key={`${hit.changeRecordId}-${hit.field}`}>
                    <TableCell>
                      <Link
                        href={viewHref("record", { targetType, targetId })}
                        className="focus-visible:outline-ring text-foreground rounded-mark font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                      >
                        <bdi>{targetId}</bdi>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <bdi>{hit.label}</bdi>
                    </TableCell>
                    <TableCell>
                      <Value value={hit.oldValue} {...state} />
                    </TableCell>
                    <TableCell>
                      <Value value={hit.newValue} {...state} />
                    </TableCell>
                    <TableCell>
                      <bdi>{hit.actor?.displayName ?? words("system")}</bdi>
                    </TableCell>
                    <TableCell>
                      <RelativeTime value={hit.occurredAt} />
                    </TableCell>
                    <TableCell>
                      {back && offered(restoreHistoryValue) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => tools.open("restore", back, hit.label)}
                        >
                          {words("restore")}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableScroll>
        {pages > 1 && (
          <Pagination
            page={found.page}
            pageCount={pages}
            busy={busy}
            onPageChange={(page) => void search(asked, page)}
          />
        )}
      </>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <Card asChild>
        <form
          aria-label={words("search")}
          onSubmit={(event) => {
            event.preventDefault();
            const next = {
              targetType: draft.targetType,
              field: draft.field.trim(),
              value: draft.value.trim(),
            };
            const missing = !next.field || !next.value;
            setShort(missing);
            if (!missing) void search(next, 1);
          }}
        >
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <FormField label={words("kind-of-record")}>
                <NativeSelect
                  value={draft.targetType}
                  onChange={(event) => change({ targetType: event.target.value })}
                >
                  {TRACKED.map((type) => (
                    <option key={type} value={type}>
                      {typeName(type, reading)}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
              <FormField
                label={words("field")}
                description={words("field-help")}
                error={short && !draft.field.trim() ? words("all-needed") : undefined}
                required
              >
                <Input
                  dir="ltr"
                  value={draft.field}
                  onChange={(event) => change({ field: event.target.value })}
                />
              </FormField>
              <FormField
                label={words("value")}
                description={words("value-help")}
                error={short && !draft.value.trim() ? words("all-needed") : undefined}
                required
              >
                <Input
                  dir="auto"
                  value={draft.value}
                  onChange={(event) => change({ value: event.target.value })}
                />
              </FormField>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-theme-sm text-foreground-muted">{words("search-logged")}</p>
              <Button type="submit" loading={busy}>
                {words("search")}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>
      <div aria-live="polite" className="flex flex-col gap-4">
        {answer()}
      </div>
    </div>
  );
}
