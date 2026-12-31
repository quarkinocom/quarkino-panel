import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import * as React from "react";

import type { Answer, Row } from "@/lib/api/shapes";
import type { Reading } from "@/lib/pages/binding";

export type Importer = Row<"listImporters", "importers">;
export type Job = NonNullable<Answer<"getExportJob">["job"]>;
/** The columns a row is found by; where any one of them will do, that is said. */
export const matchedBy = (
  { matchColumns = [], matchAnyOf }: Importer,
  { words, locale }: Reading,
): string => {
  const names = matchColumns.join(", ");
  return matchAnyOf && matchColumns.length > 1
    ? words("any-of", {
        columns: new Intl.ListFormat(locale, { type: "disjunction" }).format(matchColumns),
      })
    : names;
};

/** What a preview says a file would do. */
export type Summary = NonNullable<Job["importPreview"]>;
/** What an apply did. */
export type Outcome = NonNullable<Job["importResult"]>;
export type Mode = "all_or_nothing" | "best_effort";

/** What a preview says a file would do, in the four counts it keeps. */
export const countsOf = (summary: Summary | null | undefined) => ({
  create: summary?.counts?.create ?? 0,
  update: summary?.counts?.update ?? 0,
  skip: summary?.counts?.skip ?? 0,
  error: summary?.counts?.error ?? 0,
});

/** What is handed to the apply dialog, and what it calls once the server has taken it. */
export interface ApplyRequest {
  jobId: string;
  previewToken: string;
  mode: Mode;
  counts: ReturnType<typeof countsOf>;
  started: (mode: Mode) => void;
}

/** What is handed to the dialogs that stop a run. */
export interface StopRequest {
  jobId: string;
  name: string;
  /** Left out for an apply this window did not start: the job does not say how it writes. */
  phase: "preview" | Mode | "apply";
  asked: () => void;
}

/** What this window knows of a job that the job does not say. */
export interface Pass {
  /** The approval of its last preview, which the server says once. */
  token?: string;
  expiresAt?: string;
  /** How the apply this window started writes. */
  mode?: Mode;
  /** A stop was asked for, and the run has not ended yet. */
  stopping?: boolean;
  /** The file is big, or how big it is is not known. */
  small?: boolean;
  /** Uploaded a moment ago, to be checked without another press. */
  check?: boolean;
  /** Why the server would not check the file, in its own words: the job does not keep them. */
  refused?: string;
}

/** Kept in memory only, so it is gone with the window and never on the disk. */
const passes = new WeakMap<QueryClient, Map<string, Pass>>();

export function rememberPass(client: QueryClient, id: string, pass: Pass) {
  const held = passes.get(client) ?? new Map<string, Pass>();
  held.set(id, pass);
  passes.set(client, held);
}

/** The pass of one job, kept while the operator goes to another page and back. */
export function usePass(id: string): [Pass, (next: Pass) => void] {
  const client = useQueryClient();
  const [pass, setPass] = React.useState<Pass>(() => passes.get(client)?.get(id) ?? {});
  return [
    pass,
    (next) => {
      rememberPass(client, id, next);
      setPass(next);
    },
  ];
}

/** Under this many bytes a file is checked while the operator waits: a few thousand rows. */
export const SMALL_FILE = 200_000;

/** A reason's words, by the key the core gives it; one without words is said as its key. */
export const reasonOf = (
  { key = "", value = "" }: { key?: string; value?: string },
  words: Reading["words"],
  has: (word: string) => boolean,
) => {
  const id = key.replace(/^transfer\.import\./, "e-").replace(/\./g, "-");
  return key && has(id) ? words(id, { value }) : key;
};
