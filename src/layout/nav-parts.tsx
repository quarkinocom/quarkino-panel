"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { useNavigationState } from "@/lib/navigation/NavigationProvider";
import type { NavPlace } from "@/lib/navigation/place";
import { navLabel, type NavEntry } from "@/lib/navigation/registry";

/**
 * How many are waiting, drawn as digits and said as a sentence.
 *
 * The digits are hidden from the accessibility tree and the name gets words
 * instead: a bare "5" at the end of a link says a number and not what it
 * counts. The drawn digits are inside the spoken ones, so label-in-name still
 * holds for voice control. Nothing waiting draws nothing — the server sends a
 * zero, and a row of zeros is where an operator stops looking for the twelve.
 *
 * `dot` is the rail's: one glyph's width has no room for a number, and the
 * sentence still carries it.
 */
export function NavCount({
  count,
  appearance = "chip",
}: {
  count: number | undefined;
  appearance?: "chip" | "alert" | "dot";
}) {
  const t = useTranslations("nav");
  const locale = useLocale();
  if (!count) return null;
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          appearance === "chip" &&
            "bg-surface-raised text-foreground-muted rounded-chip ms-auto shrink-0 px-2 py-0.5 text-xs font-semibold tabular-nums",
          appearance === "alert" &&
            "bg-danger text-on-danger absolute -end-2.5 -top-2 min-w-5 rounded-full px-1 text-center text-xs font-semibold tabular-nums",
          appearance === "dot" && "bg-danger absolute end-1.5 top-1.5 size-2 rounded-full",
        )}
      >
        {appearance === "dot" ? null : formatNumber(count, { locale })}
      </span>
      {/* The space is load-bearing, and has to be its own text: a name joins
          inline text with nothing between and trims what is inside a span —
          measured, "Inbox5 items". */}{" "}
      <span className="sr-only">{t("badge-count", { count })}</span>
    </>
  );
}

/** A glyph at the navigation's one size, following the density. */
export function NavGlyph({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span aria-hidden="true" className={cn("flex shrink-0 [&_svg]:size-5", className)}>
      {children}
    </span>
  );
}

/**
 * A link to one of the menu's destinations, and not fetched before it is asked
 * for.
 *
 * `next/link` fetches every link it can see. A menu is on every page and holds
 * some sixty of them, so each page would ask for the operator's whole panel;
 * and one whose screen this panel does not have yet answers 404, which is an
 * error in the console of a page that has nothing wrong with it.
 */
export function NavLink(props: Omit<React.ComponentProps<typeof Link>, "prefetch">) {
  return <Link {...props} prefetch={false} />;
}

/**
 * Whether this row is where the operator is. `page` for the page itself and
 * `true` for one under it, so a record's page still lights its list.
 */
export function currentFor(place: NavPlace | null, entry: NavEntry): "page" | "true" | undefined {
  if (place?.entry.key !== entry.key) return undefined;
  return place.exact ? "page" : "true";
}

/** One destination in a list of them: the sidebar's row. */
export function NavRow({
  entry,
  place,
  onFollow,
}: {
  entry: NavEntry;
  place: NavPlace | null;
  /** For a menu that shuts once it has been used. */
  onFollow?: () => void;
}) {
  const t = useTranslations("nav");
  const current = currentFor(place, entry);
  return (
    <NavLink
      href={entry.path!}
      onClick={onFollow}
      aria-current={current}
      className={cn(
        "menu-item group pointer-coarse:min-h-(--tap-target)",
        current ? "menu-item-active" : "menu-item-inactive",
      )}
    >
      <NavGlyph className={current ? "menu-item-icon-active" : "menu-item-icon-inactive"}>
        {entry.icon}
      </NavGlyph>
      <span className="min-w-0 truncate">{navLabel(entry, t)}</span>
      <NavCount count={entry.badge} />
    </NavLink>
  );
}

/**
 * What stands where the tree should be while it is not there: rows of
 * placeholder, a failure with its way out, or the fact that there is nothing.
 * On the rail only the shapes fit, so a failure there is a button with a name.
 */
export function NavStatus({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("nav");
  const { status, retry } = useNavigationState();

  if (status === "ready") return null;

  if (status === "loading") {
    return (
      <div role="status" className="flex flex-col gap-3 px-2 py-3">
        <span className="sr-only">{t("loading")}</span>
        {Array.from({ length: 8 }, (_, row) => (
          <Skeleton key={row} className={cn("h-7", compact ? "mx-auto w-7" : "w-full")} />
        ))}
      </div>
    );
  }

  if (compact) return null;

  return (
    <div
      role="status"
      className="text-theme-sm text-foreground-muted flex flex-col gap-3 px-3 py-4"
    >
      <p>{t(status)}</p>
      {status === "error" && retry && (
        <Button variant="outline" size="sm" className="self-start" onClick={retry}>
          {t("retry")}
        </Button>
      )}
    </div>
  );
}
