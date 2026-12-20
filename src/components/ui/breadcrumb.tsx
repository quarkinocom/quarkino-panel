"use client";

import { ChevronDown, ChevronRight, MoreHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  SEPARATOR_MIRRORS,
  collapseTrail,
  isCurrentCrumb,
  type BreadcrumbSeparatorKind,
} from "@/components/ui/breadcrumb-trail";
import { cn } from "@/lib/cn";

/**
 * Where you are in the hierarchy, and the way back up.
 *
 * Ported from five shadcn-space demos, which between them varied two things —
 * the chrome around the trail and the mark between crumbs — and one that is
 * not a variant at all: what a single crumb carries. An icon, a menu of
 * alternatives at the same level, or nothing. So the treatments are
 * `variant` × `separator`, and the rest is per-crumb data.
 *
 * **Data rather than composition**, which is the one structural departure from
 * the source. shadcn's breadcrumb is `<BreadcrumbItem>` children and the
 * author writes the ellipsis in by hand — deciding, at authoring time, which
 * three levels of a hierarchy nobody has walked yet are the boring ones. A
 * component cannot collapse children it cannot count, and a caller who forgets
 * ships a trail that pushes the page sideways. `maxItems` is therefore a prop
 * with a default and the arithmetic is in `breadcrumb-trail.ts`, where a test
 * can hold it.
 *
 * This is the panel's only breadcrumb. `PageBreadcrumb` and `DetailShell` both
 * render through it — there were three private copies of this trail in the
 * repo before it existed, and the fourth is what happens to a component nobody
 * can find.
 */

export interface BreadcrumbSibling {
  key: string;
  /** Already translated. */
  label: string;
  href: string;
}

export interface BreadcrumbCrumb {
  key: string;
  /**
   * Already translated — the same contract `DetailShell`'s `DetailCrumb` has.
   * The navigation registry carries keys because a backend may send that tree;
   * a trail is assembled from a route the caller is already on, and the caller
   * has the words.
   */
  label: string;
  /**
   * Omitted where there is nowhere to go. Ignored on the last crumb, which is
   * where you already are — see `isCurrentCrumb`.
   */
  href?: string;
  /** A glyph before the label. A `lucide-react` icon, usually. */
  icon?: React.ReactNode;
  /**
   * Draw the icon alone. The label still names the crumb to a screen reader,
   * so this shortens the trail rather than emptying it — the root crumb, most
   * of the time.
   */
  iconOnly?: boolean;
  /**
   * Other pages at this level, behind a disclosure button *beside* the crumb.
   *
   * Beside rather than instead: the source hung the menu off the crumb's own
   * trigger and lost the link, which makes that level of the hierarchy the one
   * place in the trail you cannot actually go.
   */
  siblings?: BreadcrumbSibling[];
}

export interface BreadcrumbProps extends Omit<React.ComponentPropsWithoutRef<"nav">, "children"> {
  items: BreadcrumbCrumb[];
  /**
   * The chrome. `plain` is a bare trail, `pill` puts the whole trail in a
   * bordered capsule, `chips` boxes each crumb on its own.
   *
   * `pill` assumes a trail that fits on one line — a capsule is a one-line
   * shape, and a wrapped one is a stadium with a paragraph in it. Deep or
   * verbose trails belong in `plain`.
   */
  variant?: "plain" | "pill" | "chips";
  separator?: BreadcrumbSeparatorKind;
  /**
   * How many crumbs to show before the middle collapses behind a menu.
   *
   * A count rather than a measurement, deliberately: width is the honest
   * question and it cannot be answered before layout, which would make the
   * trail reflow after paint on every page. Four is the depth at which a trail
   * stops being read and starts being scanned. `0` opts out.
   */
  maxItems?: number;
  /**
   * The trail is still arriving. A record page knows its id before it knows
   * its parents, so the title paints first and the trail follows.
   */
  loading?: boolean;
  /**
   * The landmark's accessible name. Defaults to the component's own word,
   * because a breadcrumb's name is conventional in a way a `Toolbar`'s is not
   * — override it only on a page carrying two trails.
   */
  label?: string;
}

export function Breadcrumb({
  items,
  variant = "plain",
  separator = "chevron",
  maxItems = 4,
  loading = false,
  label,
  className,
  ...props
}: BreadcrumbProps) {
  const t = useTranslations("breadcrumb");
  const { lead, hidden, tail } = React.useMemo(
    () => collapseTrail(items, maxItems),
    [items, maxItems],
  );

  return (
    <nav
      aria-label={label ?? t("label")}
      aria-busy={loading || undefined}
      {...props}
      className={cn("min-w-0", className)}
    >
      {/* Wraps rather than scrolls: a trail is the one row on the page whose
          words must all be readable at once, and the page body never scrolls
          sideways. */}
      <ol
        className={cn(
          "text-theme-xs text-foreground-subtle flex flex-wrap items-center gap-1.5",
          // Pulled back by exactly the crumb's own inline padding, so the first
          // word sits on the content column's edge and lines up with the
          // heading underneath. Without it the trail is inset by 6px and reads
          // as very slightly broken — visible only in the two baselines side by
          // side, and only in `plain`, where the *text* is the edge. `pill` and
          // `chips` draw a box whose border is the edge, and pulling those back
          // would put the box outside the column instead.
          variant === "plain" && "-ms-1.5",
          variant === "pill" && "border-border bg-surface rounded-control border px-3 py-1",
        )}
      >
        {loading ? (
          <LoadingTrail separator={separator} />
        ) : (
          <>
            {lead.map((crumb, index) => (
              <Crumb
                key={crumb.key}
                crumb={crumb}
                variant={variant}
                separator={index === 0 ? null : separator}
                current={isCurrentCrumb(index, items.length)}
                siblingsLabel={t("siblings", { label: crumb.label })}
              />
            ))}

            {hidden.length > 0 && (
              <li className="flex items-center gap-1.5">
                <Mark kind={separator} />
                <DropdownMenu>
                  <DropdownMenuTrigger
                    aria-label={t("hidden", { count: hidden.length })}
                    className="text-foreground-subtle hover:text-foreground hover:bg-surface-raised focus-visible:outline-ring rounded-control flex size-8 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    <MoreHorizontal className="size-4" aria-hidden="true" />
                  </DropdownMenuTrigger>
                  {/* Aligned to the start so the menu opens under the crumb it
                      replaced, and mirrors with the trail. */}
                  <DropdownMenuContent align="start">
                    {hidden.map((crumb) => (
                      <DropdownMenuItem key={crumb.key} asChild>
                        <Link href={crumb.href ?? "#"}>
                          <CrumbIcon crumb={crumb} />
                          {crumb.label}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            )}

            {tail.map((crumb, index) => (
              <Crumb
                key={crumb.key}
                crumb={crumb}
                variant={variant}
                separator={separator}
                current={isCurrentCrumb(items.length - tail.length + index, items.length)}
                siblingsLabel={t("siblings", { label: crumb.label })}
              />
            ))}
          </>
        )}
      </ol>
    </nav>
  );
}

function Crumb({
  crumb,
  variant,
  separator,
  current,
  siblingsLabel,
}: {
  crumb: BreadcrumbCrumb;
  variant: "plain" | "pill" | "chips";
  /** `null` on the first crumb, which has nothing to be separated from. */
  separator: BreadcrumbSeparatorKind | null;
  current: boolean;
  siblingsLabel: string;
}) {
  // `min-h-8` on every crumb, interactive or not, so the trail is one height
  // and the row does not jump where a crumb stops being a link. The sources
  // left an icon-only crumb as a bare 16px glyph, which `responsive` puts
  // below the floor for an inline target even before a finger is involved.
  const box = cn(
    "flex min-h-8 items-center gap-1.5 rounded-control px-1.5",
    crumb.iconOnly && "justify-center px-0",
    variant === "chips" && "border-border rounded-control border px-2.5",
  );

  return (
    <li className="flex min-w-0 items-center gap-1.5">
      {separator && <Mark kind={separator} />}
      {current || !crumb.href ? (
        <span
          // Only the last crumb gets `aria-current`, and it gets it whether or
          // not the caller passed an href. A crumb with nowhere to go in the
          // middle of a trail is a grouping level, not the page you are on.
          aria-current={current ? "page" : undefined}
          className={cn(box, "text-foreground-muted min-w-0 font-medium")}
        >
          <CrumbIcon crumb={crumb} />
          <CrumbLabel crumb={crumb} />
        </span>
      ) : (
        // A real link, so the browser restores the list's scroll position on
        // the way back. A button that navigates forward to the same URL does
        // not — that is a new entry, at the top.
        <Link
          href={crumb.href}
          className={cn(
            box,
            "hover:text-foreground hover:bg-surface-raised focus-visible:outline-ring min-w-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
          )}
        >
          <CrumbIcon crumb={crumb} />
          <CrumbLabel crumb={crumb} />
        </Link>
      )}

      {crumb.siblings && crumb.siblings.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={siblingsLabel}
            className="text-foreground-subtle hover:text-foreground hover:bg-surface-raised focus-visible:outline-ring rounded-control flex size-8 shrink-0 items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <ChevronDown className="size-3.5" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {crumb.siblings.map((sibling) => (
              <DropdownMenuItem key={sibling.key} asChild>
                <Link href={sibling.href}>{sibling.label}</Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
}

function CrumbIcon({ crumb }: { crumb: BreadcrumbCrumb }) {
  if (!crumb.icon) return null;
  return (
    <span aria-hidden="true" className="flex shrink-0 items-center">
      {crumb.icon}
    </span>
  );
}

function CrumbLabel({ crumb }: { crumb: BreadcrumbCrumb }) {
  // An icon-only crumb is shorter on screen and identical to a screen reader.
  // `sr-only` rather than `aria-label` on the link, so a translated label that
  // wraps a glyph is still one accessible name and not two competing ones.
  if (crumb.iconOnly) return <span className="sr-only">{crumb.label}</span>;
  /*
    Wraps rather than truncates, which is the same call `DetailShell` makes
    about a record's title and for the same reason: the last crumb is how an
    operator knows which page they are on, and an ellipsis through the middle
    of it is the one place that is not acceptable.

    This was `truncate`, and it looked right until the matrix was photographed.
    `truncate` only bites once a flex child is squeezed, so whether a label kept
    its tail came down to how much padding the *variant* had left over — the
    same 47-character label rendered whole in `plain` and as "…escalation
    preferen…" in `pill`, three inches away in the catalogue. A rule that fires
    on leftover padding is not a rule anybody can hold in their head.

    `break-words` is what stops the trail escaping instead: a single token
    longer than the column breaks inside itself rather than pushing the page
    sideways, which is the only thing `truncate` was really guarding.
  */
  return <span className="break-words">{crumb.label}</span>;
}

/**
 * The mark between two crumbs.
 *
 * Only the chevron mirrors, and `SEPARATOR_MIRRORS` is where that is decided —
 * see the reasoning there. The dot is drawn rather than imported: lucide's
 * `Dot` is a radius-1 circle in a 24-unit viewBox, so at the size a separator
 * wants it is a pixel and a half.
 */
function Mark({ kind }: { kind: BreadcrumbSeparatorKind }) {
  const shared = "text-foreground-subtle shrink-0 select-none";

  if (kind === "chevron") {
    return (
      <ChevronRight
        aria-hidden="true"
        className={cn(shared, "size-3.5", SEPARATOR_MIRRORS.chevron && "rtl:-scale-x-100")}
      />
    );
  }

  if (kind === "slash") {
    // Punctuation, not language: a `/` between two Persian crumbs is still a
    // `/`. The same argument `<kbd>` makes for a key legend.
    return (
      <span aria-hidden="true" className={cn(shared, "text-theme-xs")}>
        {"/"}
      </span>
    );
  }

  return <span aria-hidden="true" className={cn(shared, "size-1 rounded-full bg-current")} />;
}

/**
 * A trail shaped like the trail that is coming.
 *
 * Three crumbs with the real separators between them, at the real crumb height
 * — so the header below does not move when the ancestors arrive, which is the
 * whole reason `Skeleton` asks for the content's own markup rather than a grey
 * rectangle.
 *
 * The bars are deliberately **short**. The first version used `w-16 w-24 w-16`,
 * which came to more than a four-crumb trail once the separators and the pill's
 * own padding were counted: the placeholder wrapped to two lines and the real
 * trail arrived on one, so the skeleton moved the page by 38px at the moment it
 * was there to stop it moving. A skeleton wider than its content is worse than
 * no skeleton, and the only way to see it was to photograph the two states side
 * by side.
 */
function LoadingTrail({ separator }: { separator: BreadcrumbSeparatorKind }) {
  return (
    <>
      {[0, 1, 2].map((index) => (
        <li key={index} className="flex items-center gap-1.5">
          {index > 0 && <Mark kind={separator} />}
          <span className="flex min-h-8 items-center px-1.5">
            <Skeleton className={cn("h-3", index === 1 ? "w-16" : "w-10")} />
          </span>
        </li>
      ))}
    </>
  );
}
