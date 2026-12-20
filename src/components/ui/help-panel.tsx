"use client";

import { CircleQuestionMark } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useHelp } from "@/components/ui/tour";
import { cn } from "@/lib/cn";

/**
 * What a screen is, for somebody who came back needing a fact.
 *
 * A **reference**, not a sequence: `help-and-onboarding` separates the two
 * because they are read at different times. A tour is for a first encounter; a
 * panel is for the third visit, when somebody needs to know what a status
 * means or what a field accepts.
 *
 * Its content is the same registration the tour comes from, so a screen has
 * one place where its guidance lives rather than two that drift.
 *
 * It also carries **replay**. People dismiss things by reflex and then want
 * them back, and a tour that can only ever be seen once is a tour that is lost
 * the first time somebody's finger slips.
 */
export function HelpPanel({ className }: { className?: string }) {
  const t = useTranslations("help");
  const help = useHelp();
  const [open, setOpen] = React.useState(false);
  const launching = React.useRef(false);

  const topics = help?.registration?.topics ?? [];
  // Nothing registered for this screen: no button, rather than a button that
  // opens an empty drawer.
  if (!help || (topics.length === 0 && !help.hasTour)) return null;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label={t("open-panel")}
        className={cn(
          "border-border bg-surface text-foreground-subtle hover:bg-surface-raised hover:border-border-strong focus-visible:outline-ring rounded-control flex h-11 w-11 items-center justify-center border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
          className,
        )}
      >
        <CircleQuestionMark aria-hidden="true" className="size-5" />
      </SheetTrigger>

      <SheetContent
        side="end"
        title={t("panel-title")}
        closeLabel={t("close")}
        // Radix restores focus to the trigger as part of closing, which is
        // right for a sheet the operator dismissed and wrong for one that
        // launched a tour: focus landed back on the Help button with a coach
        // mark on screen that nobody could reach. When we are launching, the
        // restore is prevented and the tour takes focus instead.
        onCloseAutoFocus={(event) => {
          if (!launching.current) return;
          event.preventDefault();
          launching.current = false;
        }}
      >
        <SheetBody scroll className="flex flex-col gap-4">
          {topics.map((topic) => (
            <section key={topic.id}>
              <h3 className="text-theme-sm text-foreground font-semibold">{t(topic.titleKey)}</h3>
              <p className="text-theme-sm text-foreground-muted leading-prose mt-1">
                {t(topic.bodyKey)}
              </p>
            </section>
          ))}

          {help.hasTour && (
            <Button
              variant="outline"
              onClick={() => {
                launching.current = true;
                setOpen(false);
                help.replayTour();
              }}
            >
              {t("replay")}
            </Button>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
