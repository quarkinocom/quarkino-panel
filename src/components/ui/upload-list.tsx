"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { Button, type ButtonBaseProps } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { StatusChip } from "@/components/ui/status-chip";
import { cn } from "@/lib/cn";
import { formatBytes } from "@/lib/format";

/**
 * One file in the list: settled, on its way, or refused.
 *
 * The state is read off the fields rather than named, so a caller cannot say
 * two things at once: an `error` is a refusal, a `progress` without one is a
 * file travelling, and neither is a file that is here.
 */
export interface UploadListItem {
  /** Stable across renders — a move is told apart from a removal by it. */
  id: string;
  /** The file's own name. Drawn in its own direction, since it is the operator's. */
  name: string;
  /** In bytes. Drawn in the reader's digits under the name of a settled file. */
  size?: number;
  /**
   * A picture of the file, drawn through `<img>` and never inline — an SVG is
   * a script container, and a policy is allowed to permit one.
   */
  preview?: string;
  /** A short word drawn in the preview's square when there is no picture: `PDF`, `VIDEO`. */
  kind?: string;
  /** From 0 to 1, while the file travels. */
  progress?: number;
  /** Already worded. Why this file did not go, in the server's words or the policy's. */
  error?: string;
}

export interface UploadListProps {
  items: readonly UploadListItem[];
  /**
   * Offers removal. Without it no row carries a *Remove* — a control that
   * exists only to mutate is absent, not disabled, which is how the read-only
   * strip is drawn. A refused file offers it too, as the way to dismiss it.
   */
  onRemove?: (id: string) => void;
  /** Offers *earlier* and *later* on each settled row, when there are two or more. */
  onMove?: (id: string, to: number) => void;
  disabled?: boolean;
  /**
   * Where focus goes when the last row that could take it is removed. The
   * picker beside the list, usually: the keyboard stays in the control rather
   * than falling back to the top of the page.
   */
  fallbackFocus?: React.RefObject<HTMLElement | null>;
  className?: string;
}

/**
 * The files a control is holding, with what each one is doing.
 *
 * It was `MediaField`'s own strip until recently, which made it reachable only
 * through `SchemaForm` — a screen that took `DropZone` on its own for an
 * import or an attachment had to write the list again, and the copy that gets
 * written again is the one without the focus rescue and the per-file refusal.
 * `DropZone` holds no policy, deliberately; this holds no upload. Whoever does
 * the uploading hands over the rows.
 *
 * Not named `FileList`, which the issue asked for, because that is the DOM's
 * own interface — the thing a picker hands over — and importing a component
 * under that name shadows it in exactly the module that also reads a picker.
 */
export function UploadList({
  items,
  onRemove,
  onMove,
  disabled,
  fallbackFocus,
  className,
}: UploadListProps) {
  const t = useTranslations("upload-list");
  // What the last reorder or removal did. A move nobody can hear is a move a
  // keyboard user cannot verify — the same sentence `TreeView` was built on,
  // and the reason the message carries the landing position rather than the
  // key that was pressed.
  const [announcement, setAnnouncement] = React.useState("");

  /**
   * Where focus goes when the control under it stops being usable — decided
   * **at click time**, `Pagination`'s pattern and for its reason: a move that
   * lands a row first or last disables the very button being pressed, a
   * removal unmounts it, and in both cases the browser drops focus on `body`
   * during the commit, where no effect can read where it had been. Each entry
   * is `<id>:<action>`, or the fallback; the effect takes the first candidate
   * that exists and is enabled.
   *
   * Every successful move sets a rescue, not only the boundary ones: React
   * reorders the `<li>`s by moving DOM nodes, and moving the node that holds
   * focus blurs it — so even a mid-list move can silently dump the keyboard
   * back to the top of the page.
   */
  const actions = React.useRef(new Map<string, HTMLButtonElement>());
  const rescue = React.useRef<string[] | null>(null);
  const registerAction = (key: string) => (node: HTMLButtonElement | null) => {
    if (node) actions.current.set(key, node);
    else actions.current.delete(key);
  };

  // The rescue runs when the new order has landed, not when the click
  // happened: the list is controlled, so between the two the buttons it would
  // focus do not exist yet.
  const order = items.map((item) => item.id).join("\n");
  React.useEffect(() => {
    const wanted = rescue.current;
    if (!wanted) return;
    rescue.current = null;
    for (const key of wanted) {
      const target = key === FALLBACK ? fallbackFocus?.current : actions.current.get(key);
      if (target && !(target as HTMLButtonElement).disabled) {
        target.focus();
        return;
      }
    }
  }, [order, fallbackFocus]);

  const settled = items.filter(isSettled);

  // Both take the pressed element rather than reading `document.activeElement`
  // in the effect: the browser blurs a control the instant it disables or
  // unmounts, during the commit, so by then there is nothing left to read.
  // The guard matters in the other direction too — a pointer that never
  // focused the button (some browsers do not focus on click) must not have
  // focus yanked to wherever the rescue would put it.
  const remove = (item: UploadListItem, pressed: HTMLButtonElement) => {
    if (!onRemove) return;
    const index = items.findIndex((candidate) => candidate.id === item.id);
    // A press on a row that has already gone — a second click landing after
    // the first one's commit — has nothing left to remove.
    if (index < 0) return;
    const after = items[index + 1];
    const before = items[index - 1];
    if (document.activeElement === pressed) {
      rescue.current = [
        ...(after ? [`${after.id}:remove`] : []),
        ...(before ? [`${before.id}:remove`] : []),
        FALLBACK,
      ];
    }
    setAnnouncement(t("removed", { name: item.name }));
    onRemove(item.id);
  };

  const move = (item: UploadListItem, delta: number, pressed: HTMLButtonElement) => {
    if (!onMove) return;
    const index = settled.findIndex((candidate) => candidate.id === item.id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= settled.length) return;
    if (document.activeElement === pressed) {
      // The pressed arrow first; the row's other arrow when the move just
      // disabled it by landing the row at an end of the list.
      rescue.current =
        delta < 0
          ? [`${item.id}:earlier`, `${item.id}:later`]
          : [`${item.id}:later`, `${item.id}:earlier`];
    }
    setAnnouncement(t("moved", { name: item.name, position: target + 1, total: settled.length }));
    onMove(item.id, target);
  };

  const reorderable = onMove !== undefined && settled.length > 1;
  const interactive = onRemove !== undefined || reorderable;
  const announces = onRemove !== undefined || onMove !== undefined;

  return (
    <>
      {items.length > 0 && (
        <ul className={cn("flex flex-col gap-2", className)}>
          {items.map((item) => {
            const index = settled.indexOf(item);
            const failed = item.error !== undefined;
            const travelling = !failed && item.progress !== undefined;
            return (
              <li
                key={item.id}
                // The wrap is the fallback, not the layout: with the actions
                // a fixed ~120px in every locale and the name carrying a real
                // minimum, the row is one line at every width the catalogue
                // renders, and a container too narrow for both drops the
                // actions under the name instead of squeezing it — reshape,
                // never shrink.
                className={cn(
                  "border-border bg-surface rounded-panel flex items-center gap-3 border p-2",
                  (interactive || !isSettled(item)) && "flex-wrap",
                )}
              >
                <FileSummary item={item}>
                  {failed ? (
                    <span className="text-theme-xs text-danger-strong block">{item.error}</span>
                  ) : travelling ? (
                    <Progress
                      label={t("uploading-name", { name: item.name })}
                      labelHidden
                      value={(item.progress ?? 0) * 100}
                      size="sm"
                      layout="inline"
                      className="mt-1"
                    />
                  ) : null}
                </FileSummary>
                {/* Glyphs, not words: three worded buttons cost 300px in
                    English and more in Persian, and at the widths in between
                    the flex maths paid for them out of the filename — the one
                    thing that says which file "Remove" is about to act on.
                    The arrows do not mirror; the list is vertical, so earlier
                    is up in both directions. Each accessible name carries the
                    file's own name, because three rows of identical "Remove"
                    is the same identity problem in a screen reader. */}
                {(failed || travelling || interactive) && (
                  <span className="ms-auto flex shrink-0 items-center gap-1 pointer-coarse:gap-2">
                    {failed || travelling ? (
                      <StatusChip tone={failed ? "danger" : "progress"}>
                        {failed ? t("rejected") : t("uploading")}
                      </StatusChip>
                    ) : (
                      reorderable && (
                        <>
                          <RowAction
                            ref={registerAction(`${item.id}:earlier`)}
                            label={t("move-earlier", { name: item.name })}
                            disabled={disabled || index === 0}
                            onClick={(event) => move(item, -1, event.currentTarget)}
                          >
                            <ArrowUp aria-hidden="true" className="size-4" />
                          </RowAction>
                          <RowAction
                            ref={registerAction(`${item.id}:later`)}
                            label={t("move-later", { name: item.name })}
                            disabled={disabled || index === settled.length - 1}
                            onClick={(event) => move(item, 1, event.currentTarget)}
                          >
                            <ArrowDown aria-hidden="true" className="size-4" />
                          </RowAction>
                        </>
                      )
                    )}
                    {/* A travelling file is not removable: the request is
                        already out, and a row that vanished while the bytes
                        kept going would be the list lying about the server. */}
                    {onRemove && !travelling && (
                      <RowAction
                        ref={registerAction(`${item.id}:remove`)}
                        label={t(failed ? "dismiss" : "remove", { name: item.name })}
                        disabled={disabled}
                        // Removal sits a step apart from the reorder pair, so
                        // the destructive control is not one mis-tap from a
                        // routine one.
                        className={cn((failed || reorderable) && "ms-1 pointer-coarse:ms-2")}
                        onClick={(event) => remove(item, event.currentTarget)}
                      >
                        <X aria-hidden="true" className="size-4" />
                      </RowAction>
                    )}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {/* Politely: the operator asked for the move, so what needs saying is
          where the file landed — a fact the list shows and a screen reader
          otherwise has no way to check. Mounted while the list is empty too,
          or the removal of the last file would be the one nobody hears. */}
      {announces ? (
        <span aria-live="polite" className="sr-only">
          {announcement}
        </span>
      ) : null}
    </>
  );
}

const isSettled = (item: UploadListItem) => item.error === undefined && item.progress === undefined;

/** The candidate of last resort. */
const FALLBACK = "fallback";

/**
 * What a file *is*, with nothing that changes it — plus whatever the row says
 * about it under the name.
 */
function FileSummary({ item, children }: { item: UploadListItem; children?: React.ReactNode }) {
  const locale = useLocale();
  const lead = item.preview ? (
    // eslint-disable-next-line @next/next/no-img-element -- the URL is the backend's proxy, not a known host next/image can be configured for.
    <img
      src={item.preview}
      alt=""
      className="bg-surface-sunken rounded-control h-10 w-10 shrink-0 object-cover"
    />
  ) : item.kind ? (
    <span className="bg-surface-sunken text-theme-xs text-foreground-subtle rounded-control flex h-10 w-10 shrink-0 items-center justify-center">
      {item.kind}
    </span>
  ) : null;
  return (
    <>
      {lead}
      {/* A floor, not `min-w-0`: with basis 0 the name's hypothetical size is
          zero, so line-breaking never wraps on its behalf — whatever else is
          on the row takes its width and the name absorbs the remainder, which
          at the wrong widths is nothing. With a real minimum the name
          always keeps ellipsis room, and a row too narrow for name and
          actions together wraps instead of starving it. */}
      {/* A `div`, not a `span`: it holds the caller's progress and messages,
          which are blocks, and a block in a phrasing parent is repaired by
          each parser its own way. */}
      <div className="min-w-12 flex-1">
        {/* `dir="auto"` because a filename is an identifier whose direction is
            the *name's*, not the panel's, and truncation happens at the
            logical end. Inheriting the panel's direction truncated
            `specification.pdf` to `ation.pdf` under `fa`. Not `dir="ltr"`:
            these names are an operator's, and a Persian one would then
            truncate from the wrong end instead. The attribute carries
            `unicode-bidi: isolate` with it, so a name cannot reorder against
            the size beneath it either. */}
        <span dir="auto" className="text-theme-sm text-foreground block truncate">
          {item.name}
        </span>
        {item.size !== undefined && children == null && (
          <span className="text-theme-xs text-foreground-subtle">
            {formatBytes(item.size, { locale })}
          </span>
        )}
        {children}
      </div>
    </>
  );
}

/**
 * One row action: a glyph in a square, named for the file it acts on. A
 * component rather than four call sites because the accessible name is
 * required — a `label` prop makes forgetting it a type error.
 */
interface RowActionProps extends Omit<ButtonBaseProps, "aria-label" | "size" | "variant"> {
  label: string;
}

const RowAction = React.forwardRef<HTMLButtonElement, RowActionProps>(function RowAction(
  { label, className, children, ...props },
  ref,
) {
  return (
    <Button
      ref={ref}
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      {...props}
      className={cn("shrink-0", className)}
    >
      {children}
    </Button>
  );
});
