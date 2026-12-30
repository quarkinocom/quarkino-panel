"use client";
import Link from "next/link";

import {
  listHelpdeskBans,
  listHelpdeskCannedReplies,
} from "@/lib/api/generated/quarkino-operations";
import { cn } from "@/lib/cn";
import { usePage } from "@/lib/pages/PageProvider";

const PAGES = [
  { view: "desk", operation: undefined },
  { view: "canned", operation: listHelpdeskCannedReplies },
  { view: "bans", operation: listHelpdeskBans },
] as const;

/** The desk, its canned replies and its bans: three pages, each only where it may be read. */
export function HelpdeskTabs({
  at,
  className,
}: {
  at: "desk" | "canned" | "bans";
  className?: string;
}) {
  const { offered, reading, viewHref } = usePage();
  return (
    <nav
      aria-label={reading.words("tabs")}
      className={cn("border-border flex gap-1 overflow-x-auto border-b", className)}
    >
      {PAGES.filter(({ operation }) => offered(operation)).map(({ view }) => (
        <Link
          key={view}
          href={viewHref(view)}
          aria-current={view === at ? "page" : undefined}
          className={cn(
            "text-theme-sm focus-visible:outline-ring flex min-h-11 shrink-0 items-center border-b-2 px-4 font-medium focus-visible:outline-2 focus-visible:-outline-offset-2",
            view === at
              ? "border-primary text-foreground"
              : "text-foreground-muted hover:text-foreground border-transparent",
          )}
        >
          {reading.words(`tab-${view}`)}
        </Link>
      ))}
    </nav>
  );
}

/** The same, over the two lists. */
export const CannedTabs = () => <HelpdeskTabs at="canned" />;
export const BansTabs = () => <HelpdeskTabs at="bans" />;
