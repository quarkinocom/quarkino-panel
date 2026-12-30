"use client";
import { SkeletonText } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { languageName, otherLanguages, standingChip, wordsOf } from "../translation/translation";
import { useTranslationReading } from "../translation/useTranslationReading";
import { partsOf, type SpecForm } from "./spec-forms";

/** What of the form is said in each of the site's other languages. */
export function Coverage({ record: form }: { record: SpecForm }) {
  const { reading } = usePage();
  const own = useTranslationReading();
  // The form's answer has its words, and not which languages the site has.
  const { record, error, refetch } = useRecord(wordsOf("specForm", form.id));
  if (!record)
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={4} />
    );
  const languages = otherLanguages(record);
  if (languages.length === 0)
    return <p className="text-theme-sm text-foreground-muted">{reading.words("no-languages")}</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{reading.words("what")}</TableHead>
          {languages.map((code) => (
            <TableHead key={code}>{languageName(code, reading)}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {partsOf(form, reading).map((part) => (
          <TableRow key={part.id}>
            <TableHead scope="row">
              <bdi>{part.label}</bdi>
              {"hint" in part && (
                <span className="text-theme-xs text-foreground-muted block font-normal">
                  {part.hint}
                </span>
              )}
            </TableHead>
            {languages.map((code) => (
              <TableCell key={code}>
                <Chips chips={[standingChip(part.in(code), own)]} />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
