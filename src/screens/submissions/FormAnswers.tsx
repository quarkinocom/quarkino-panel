"use client";
import * as React from "react";

import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { formatList } from "@/lib/format";
import { Cell } from "@/lib/pages/cells";
import type { CellValue } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";
import type { ColumnKind } from "@/lib/pages/schema";
import { BlockCard } from "@/lib/pages/block-card";

import type { Answered, Submission } from "./submissions";

/** What an answer is, in the words of a cell. */
function drawn(
  { type, value }: Answered,
  words: (key: string, values?: Record<string, string | number>) => string,
  locale: string,
): { kind: ColumnKind; value: CellValue } {
  if (value === null || value === undefined || value === "") return { kind: "text", value: null };
  if (type === "FILE") {
    return { kind: "text", value: words("file-answer", { id: String(value) }) };
  }
  if (Array.isArray(value)) {
    return {
      kind: "text",
      value: value.length === 0 ? null : formatList(value.map(String), { locale }),
    };
  }
  if (typeof value === "boolean" || typeof value === "number") return { kind: "text", value };
  if (type === "DATE") return { kind: "date", value: String(value) };
  return {
    kind: type === "EMAIL" || type === "PHONE" ? "code" : "text",
    value: String(value),
  };
}

/** The answers of the form that was sent, each under the label the sender saw. */
export function FormAnswers({ record: { values = [] } }: { record: Submission }) {
  const { reading } = usePage();
  const { words, locale } = reading;
  const hasFile = values.some(({ type, value }) => type === "FILE" && value);
  if (values.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-answers")}</p>;
  }
  return (
    <BlockCard>
      <CardContent>
        <FactList
          items={values.map((answer, index) => {
            const { kind, value } = drawn(answer, words, locale);
            return {
              id: answer.key ?? String(index),
              label: answer.label ?? answer.key ?? "",
              value: value === null ? undefined : <Cell kind={kind} value={value} />,
              missingReason: words("no-answer"),
            };
          })}
        />
        {hasFile && (
          <p className="text-theme-xs text-foreground-muted mt-3">{words("file-note")}</p>
        )}
      </CardContent>
    </BlockCard>
  );
}
