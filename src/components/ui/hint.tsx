"use client";

import { CircleQuestionMark } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/cn";

export interface HintProps {
  /** A translation key. Never a sentence — no explanatory copy in a component. */
  bodyKey: string;
  /** Names the control this is about, for the trigger's accessible name. */
  labelKey: string;
  className?: string;
}

/**
 * One thing, explained where it is.
 *
 * `help-and-onboarding` draws the line: a tour explains a **sequence**, a
 * panel is a **reference**, a hint is about **one thing** — a format, a
 * constraint, a consequence. Reaching for a tour where a hint would do trains
 * people to skip tours.
 *
 * It is a Popover and not a Tooltip on purpose. **Below the mobile breakpoint
 * there is no hover at all**, and a hint that only appears on hover is a hint
 * half the operators never see. A button that opens on click works with a
 * pointer, a finger and a keyboard alike.
 *
 * The trigger is a real button with a real name, not an icon with a title
 * attribute — "circle" is what a screen reader says about the latter.
 */
export function Hint({ bodyKey, labelKey, className }: HintProps) {
  const t = useTranslations("help");

  return (
    <Popover>
      <PopoverTrigger
        aria-label={t("about", { label: t(labelKey) })}
        className={cn(
          "text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-control inline-flex h-6 w-6 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
          className,
        )}
      >
        <CircleQuestionMark aria-hidden="true" className="size-4" />
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" label={t("about", { label: t(labelKey) })}>
        <p className="text-theme-sm text-foreground-muted">{t(bodyKey)}</p>
      </PopoverContent>
    </Popover>
  );
}
