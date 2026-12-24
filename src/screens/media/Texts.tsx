"use client";
import * as React from "react";

import { CardContent } from "@/components/ui/card";
import { FactList } from "@/components/ui/fact-list";
import { usePage } from "@/lib/pages/PageProvider";
import { BlockCard } from "@/lib/pages/block-card";

import { writtenIn, type Asset } from "./media";

const TEXTS = ["altText", "title", "caption"] as const;

/** Every text the file has, in every language it is written in. */
export function Texts({ record }: { record: Asset }) {
  const { words, locale } = usePage().reading;
  const languages = new Intl.DisplayNames([locale], { type: "language" });
  const items = TEXTS.flatMap((key) =>
    writtenIn(record[key]).map((code) => ({
      id: `${key}.${code}`,
      label: words("in-language", { field: words(`field.${key}`), language: languages.of(code)! }),
      value: (
        <span lang={code} dir="auto">
          {record[key][code]}
        </span>
      ),
      missingReason: words("no-texts"),
    })),
  );
  return (
    <BlockCard>
      <CardContent>
        {items.length > 0 ? (
          <FactList items={items} />
        ) : (
          <p className="text-theme-sm text-foreground-muted">{words("no-texts")}</p>
        )}
      </CardContent>
    </BlockCard>
  );
}
