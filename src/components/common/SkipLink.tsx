"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

import { MAIN_CONTENT_ID } from "./MainContent";

/**
 * The first tab stop on every page: straight to the content.
 *
 * Without it a keyboard operator tabs through the whole sidebar — twenty-odd
 * stops — on every page load before reaching anything the page is for, and a
 * screen reader's "jump to main" had nowhere to go because there was no
 * `<main>`. Rendered once, in the root layout, ahead of everything else in the
 * body, so it is first in every route whatever that route's layout draws.
 *
 * Invisible until focused, then drawn above the sticky header — which is at
 * `z-chrome` now — and above an open window too, which is why it sits
 * higher than either. `start` rather than a side, so it
 * appears at the reading edge in either direction.
 */
export function SkipLink() {
  const t = useTranslations("common");
  return (
    <Button
      asChild
      variant="outline"
      size="sm"
      // Hidden *unless* focused, rather than `sr-only` undone on focus:
      // `not-sr-only` resets padding to zero, and the button came back as an
      // 85×17 sliver of text with no room around it — measured, on every route.
      className={cn("z-overlay fixed start-3 top-3", "not-focus-visible:sr-only")}
    >
      <a href={`#${MAIN_CONTENT_ID}`}>{t("skip-to-content")}</a>
    </Button>
  );
}
