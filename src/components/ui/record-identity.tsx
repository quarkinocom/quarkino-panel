import * as React from "react";

import { AvatarBesideName } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

export interface RecordIdentityProps extends Omit<
  React.ComponentPropsWithoutRef<"span">,
  "children" | "title"
> {
  /**
   * What leads the cell — an `Avatar`, a logo, a thumbnail, a glyph tile.
   *
   * A node rather than a `src`, and that is the decision this component makes
   * rather than ducks. `Avatar` falls back to initials because a person
   * without a photo is the normal case; a logo, a thumbnail and an icon tile
   * have no initials and each already has the component that knows their
   * shape — `AspectRatio` holds a picture's box before it arrives, and
   * `ItemMedia variant="icon"` draws the bordered square a bare glyph needs to
   * stop reading as a stray mark. Taking a node keeps all three and teaches
   * this component none of them.
   *
   * **An `Avatar` here is decorative by default**: the record's name is
   * `primary`, directly beside it, so the image's alternative text and the
   * initials' name would say it a second time. Its presence dot still speaks.
   * If the media names something `primary` does not, give the `Avatar`
   * `decorative={false}`.
   *
   * **Nothing is reserved when it is absent.** A column of empty squares on
   * the half of the records with no picture is worse than a ragged column, and
   * a caller who wants it even is the one who knows what belongs in the gap.
   */
  media?: React.ReactNode;
  /**
   * Which record this is. Already the record's own value, not a translated
   * label — a name, a title, a machine name.
   */
  primary: React.ReactNode;
  /** One line of context: an email, a role, a slug, an author, a date. */
  secondary?: React.ReactNode;
  /**
   * The full primary value, when it is a string the cell may have to clip.
   *
   * Deliberately an explicit prop rather than read off `primary`, which may be
   * a node. Same bargain `DataColumn.truncate` strikes: a value cannot be
   * clipped unless the whole of it is still available.
   */
  title?: string;
}

/**
 * A record, shown as the thing it is: something leading it, its name, and one
 * line of context.
 *
 * **The most repeated shape in the sixteen screens this came from — twelve of
 * sixteen** — and until now every one of ours would have assembled it by hand
 * inside `DataColumn.cell`, which is where a design system leaks.
 *
 * ```tsx
 * {
 *   id: "who",
 *   header: t("column.person"),
 *   cell: (row) => (
 *     <RecordIdentity
 *       media={<Avatar name={row.name} src={row.avatar} size="small" />}
 *       primary={row.name}
 *       secondary={row.email}
 *       title={row.name}
 *     />
 *   ),
 * }
 * ```
 *
 * **It is not `Item`, and the difference is not cosmetic.** `Item` is a row of
 * a list: it renders an `<li>` inside an `ItemGroup`, it draws its own ground
 * and padding, and its title **wraps** — because a row's identity is the whole
 * point of the row and a record you cannot identify is a row with no purpose.
 * A table cell is the opposite on every count: the `<td>` already owns the
 * padding and the ground, and `ui` is firm that *"a cell truncates and shows
 * the full value in a tooltip; it does not wrap to three lines and shove the
 * row height around"*. A hundred rows whose height depends on the longest name
 * is a list nobody can scan.
 *
 * **Do not put `truncate` on the column as well.** `DataTable` implements it
 * as `white-space: nowrap` on a wrapper, and `text-overflow` applies to the
 * block that carries it and never to a descendant — so a two-line cell inside
 * one is clipped at 320px with no ellipsis to say so. This clips itself, per
 * line, where the ellipsis lands on the line that lost something.
 */
export const RecordIdentity = React.forwardRef<HTMLSpanElement, RecordIdentityProps>(
  function RecordIdentity({ media, primary, secondary, title, className, ...props }, ref) {
    return (
      // Spans all the way down, because the commonest place for this is inside
      // `DataTable`'s truncation wrapper, which is a `<span>` — and a `<div>`
      // there is an invalid content model.
      <span
        ref={ref}
        {...props}
        // `min-w-0` on the row and again on the column below it. A flex item's
        // automatic minimum size is its content, so without both an unbroken
        // identifier pushes the rest of the row out and takes the page's
        // horizontal scroll with it — which `responsive` names as the cause of
        // every sideways scroll in this repo.
        className={cn("flex min-w-0 items-center gap-2.5 text-start", className)}
      >
        {media && (
          <span className="flex shrink-0 items-center">
            <AvatarBesideName>{media}</AvatarBesideName>
          </span>
        )}
        <span className="flex min-w-0 flex-col">
          <span
            title={title}
            // `dir="auto"` for the reason `Item`, `AuditTimeline` and
            // `TreeView` already carry it: this is a value from a server, and a
            // Persian panel lists English records constantly.
            dir="auto"
            className="text-theme-sm text-foreground truncate font-medium"
          >
            {primary}
          </span>
          {secondary !== undefined && secondary !== null && (
            <span dir="auto" className="text-theme-xs text-foreground-muted truncate">
              {secondary}
            </span>
          )}
        </span>
      </span>
    );
  },
);

export default RecordIdentity;
