"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import type { Reading } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

/** The page's reading with the words of a translation, which any page may draw. */
export function useTranslationReading(): Reading {
  const { reading } = usePage();
  const t = useTranslations("pages.translations");
  return React.useMemo(
    () => ({ ...reading, words: (key, values) => t(key as Parameters<typeof t>[0], values) }),
    [reading, t],
  );
}
