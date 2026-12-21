"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Heading } from "@/components/ui/heading-level";
import { RelativeTime } from "@/components/ui/relative-time";
import { StatusChip } from "@/components/ui/status-chip";
import {
  createReportAnnotation,
  deleteReportAnnotation,
  updateReportAnnotation,
} from "@/lib/api/generated/quarkino-operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import { formatDayRange } from "@/lib/format";
import { usePage } from "@/lib/pages/PageProvider";

import type { Annotation, Result } from "./reports";

/** What a note is about, for the dialog that writes one. */
export interface NoteSubject {
  granularity: string;
  calendar: string;
  window: Result["window"];
  /** The periods on the chart, by the keys the answer gives them. */
  periods: string[];
}

const subjectOf = ({ granularity, calendar, window, series }: Result): NoteSubject => ({
  granularity,
  calendar,
  window,
  periods: [
    ...new Set(
      series
        .filter(({ axis }) => axis === "time")
        .flatMap(({ points }) => (points ?? []).flatMap(({ t }) => t ?? [])),
    ),
  ],
});

/** What colleagues wrote about these days. Only its author may change a note. */
export function Notes({ result }: { result: Result }) {
  const { offered, reading, tools } = usePage();
  const { words, locale } = reading;
  const { session } = useSession();
  const notes = [...(result.annotations ?? [])].sort(
    (a, b) => Number(b.isPinned ?? false) - Number(a.isPinned ?? false),
  );
  const daysOf = ({ periodStart, periodEnd }: Annotation) =>
    periodStart && periodEnd ? formatDayRange(periodStart, periodEnd, { locale }) : null;

  return (
    <section aria-label={words("notes")} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading className="text-foreground text-lg font-semibold">{words("notes")}</Heading>
        {offered(createReportAnnotation) && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => tools.open("note", subjectOf(result))}
          >
            {words("add-note")}
          </Button>
        )}
      </div>
      <p className="text-theme-sm text-foreground-muted">{words("notes-body")}</p>
      {notes.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{words("notes-none")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {notes.map((note) => (
            <li key={note.id}>
              <Card>
                <CardContent className="flex flex-col gap-2">
                  <div className="text-theme-xs text-foreground-muted flex flex-wrap items-center gap-2">
                    <bdi className="text-foreground font-medium">
                      {note.author && !note.author.deleted
                        ? note.author.displayName
                        : words("someone")}
                    </bdi>
                    {note.createdAt && <RelativeTime value={note.createdAt} />}
                    <bdi>{daysOf(note)}</bdi>
                    {note.isPinned && <StatusChip tone="info">{words("pinned")}</StatusChip>}
                    {note.parentId && <StatusChip tone="neutral">{words("reply")}</StatusChip>}
                  </div>
                  <p
                    dir="auto"
                    className="text-theme-sm text-foreground leading-prose wrap-anywhere whitespace-pre-line"
                  >
                    {note.body}
                  </p>
                  {note.id && note.authorId === session?.id && (
                    <div className="flex flex-wrap gap-2">
                      {offered(updateReportAnnotation) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => tools.open("noteEdit", note)}
                        >
                          {words("edit-note")}
                        </Button>
                      )}
                      {offered(deleteReportAnnotation) && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => tools.open("noteDelete", note)}
                        >
                          {words("remove-note")}
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
