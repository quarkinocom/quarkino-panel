"use client";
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
import { SkeletonText } from "@/components/ui/skeleton";
import type { Operation } from "@/lib/api/operations";
import { ReadFailure } from "@/lib/pages/blocks";
import { Chips } from "@/lib/pages/cells";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import {
  calledBy,
  languageName,
  otherLanguages,
  standingChip,
  standingIn,
  wordIn,
  wordsOf,
  type AskedWords,
  type Kind,
  type Translated,
} from "./translation";
import { useTranslationReading } from "./useTranslationReading";

/** Every other language of the site, and what this record has in it. */
export function Translations({
  entity,
  record: subject,
  edit,
  dialog,
}: {
  entity: Kind;
  record: Translated;
  /** What writing its words asks for. */
  edit: Operation;
  /** The dialog that writes them, by its id in the page's config. */
  dialog: string;
}) {
  const { offered, tools } = usePage();
  const reading = useTranslationReading();
  const { words } = reading;
  const { record, error, refetch } = useRecord(wordsOf(entity, subject.id));
  const name = calledBy(subject);

  if (!record)
    return error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={2} />
    );
  const languages = otherLanguages(record);
  if (languages.length === 0)
    return <p className="text-theme-sm text-foreground-muted">{words("one-language")}</p>;
  return (
    <ItemGroup separated>
      {languages.map((code) => {
        const language = languageName(code, reading);
        const standing = standingIn(record, code);
        const asked: AskedWords = { ...subject, entity, language: code };
        return (
          <Item key={code} className="flex-wrap">
            <ItemContent className="min-w-40">
              <ItemTitle>{language}</ItemTitle>
              <ItemDescription>
                <bdi>{wordIn(record, code) || words("not-translated")}</bdi>
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Chips chips={[standingChip(standing, reading)]} />
              {offered(edit) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={words("translate-into", { name, language })}
                  onClick={() => tools.open(dialog, asked, name)}
                >
                  {words("translate")}
                </Button>
              )}
              {offered(edit) && standing !== "missing" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={words("clear-of", { name, language })}
                  onClick={() => tools.open("clearTranslation", asked, name)}
                >
                  {words("clear")}
                </Button>
              )}
            </ItemActions>
          </Item>
        );
      })}
    </ItemGroup>
  );
}
