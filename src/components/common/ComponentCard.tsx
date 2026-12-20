import React from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/cn";

interface ComponentCardProps {
  title: string;
  children: React.ReactNode;
  /** Extra classes for the card itself. */
  className?: string;
  /** One line under the title. */
  desc?: string;
}

/**
 * The showcase card the demo routes group a subject in.
 *
 * **It renders through `Card` and owns no geometry of its own**, and the
 * reason is what it used to be: `rounded-surface border border-gray-200
 * bg-white dark:border-gray-800 dark:bg-white/3`, with `text-gray-800
 * dark:text-white/90` on the heading and its own paddings. That is a second
 * card, on the un-ported TailAdmin palette, wrapping every section of
 * `/form-elements`, `/basic-tables`, `/bar-chart` and `/line-chart` — thirteen
 * call sites — and it re-branded nowhere.
 *
 * **No gate could see it, and that is the finding rather than the fix.**
 * `check-brand-palette` passes any scale `globals.css` declares, and `gray` is
 * one; `bg-white` is not a `<name>-<step>` scale at all, so its regex never
 * looks. So ten utilities that bypass `--app-surface`, `--app-border` and
 * `--app-foreground` sat behind ten green scanners. The override surface says
 * `--app-surface: var(--color-white)` — a fork moving its surface to an
 * off-white moved everything except the card its showcase is drawn in.
 *
 * The class string was also concatenated rather than merged, so `className`
 * could never override anything: `cn()` is what runs tailwind-merge, and this
 * is the `text-theme-sm` hazard `cn.ts` carries a paragraph about.
 */
const ComponentCard: React.FC<ComponentCardProps> = ({ title, children, className, desc }) => {
  return (
    <Card className={cn(className)}>
      <CardHeader>
        {/* A column inside the row: `CardHeader` lays out title against action,
            and the description belongs under the title rather than beside it. */}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {/* `level={2}`: a showcase card sits directly under the page's
              `<h1>`, and `Card`'s default of 3 assumes a section between
              them — on every demo route it skipped a level. */}
          <CardTitle level={2}>{title}</CardTitle>
          {desc ? <CardDescription>{desc}</CardDescription> : null}
        </div>
      </CardHeader>

      {/* A rule under the heading, which is the one thing this adds to a `Card`:
          a showcase card holds a component rather than prose, and the border is
          what says where the specimen starts. Full-bleed deliberately — `Card`
          keeps its inline padding on the slots, so a divider drawn here spans
          the whole surface instead of stopping short of both edges. */}
      <div role="presentation" className="border-border border-t" />

      <CardContent>
        <div className="space-y-6">{children}</div>
      </CardContent>
    </Card>
  );
};

export default ComponentCard;
