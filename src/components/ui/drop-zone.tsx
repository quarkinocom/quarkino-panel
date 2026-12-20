"use client";

import { Upload } from "lucide-react";
import * as React from "react";

import { ICON_HALO } from "@/components/ui/icon-halo";
import { cn } from "@/lib/cn";

import {
  carriesFiles,
  isDragActive,
  nextDragDepth,
  readDroppedEntries,
  type DroppedEntry,
} from "./drop-zone-drag";

export interface DropZoneProps extends Omit<React.ComponentPropsWithoutRef<"div">, "onDrop"> {
  /**
   * Files somebody dropped. **Nothing here has checked them** — not the type,
   * not the size, not how many. The caller owns the policy, because only the
   * caller knows what the server issued.
   */
  onFiles: (files: File[]) => void;
  /**
   * A folder was dropped, and nothing inside it was read. Without a handler a
   * folder is ignored, which is better than reporting it as a bad file.
   */
  onDirectory?: (count: number) => void;
  /** What the zone says while nothing is over it. */
  label: React.ReactNode;
  /** What it says while a drag is over it. Falls back to `label`. */
  activeLabel?: React.ReactNode;
  /** What may be dropped, said before anything is. */
  description?: React.ReactNode;
  /** The zone accepts nothing. */
  disabled?: boolean;
  /** Why it accepts nothing. Falls back to `label`. */
  disabledLabel?: React.ReactNode;
  /** Replaces the default glyph. Decorative either way. */
  icon?: React.ReactNode;
  /**
   * The keyboard and coarse-pointer route to the same files — a button that
   * opens a picker.
   *
   * The zone itself is not focusable and has no click handler, so this is not
   * a convenience: it is the only way in for anyone not holding a mouse, and
   * there is no file drag at all on a touch screen.
   */
  children: React.ReactNode;
}

/**
 * A surface that accepts dropped files.
 *
 * It is **not an uploader**. It holds no policy, no upload service and no
 * value, and it does not know what a file is for — it reports what landed on
 * it and the caller decides everything else. `MediaField` is the thing in this
 * base that uploads, and it composes this.
 *
 * Two decisions are worth knowing about before reading the handlers:
 *
 * - **The zone has no tab stop of its own.** Everything a person can operate
 *   is in `children`. `react-dropzone`'s `getRootProps()` would add a
 *   focusable root and a second hidden `<input type="file">` beside whatever
 *   button the caller already has, which is precisely the pair `MediaField`
 *   removed once already.
 * - **A file drag is `preventDefault`ed even while disabled.** Not doing so
 *   lets the browser handle the drop — which means navigating away from the
 *   panel to display the file, losing whatever was half-typed in the form
 *   around it. A refusal has to be an active refusal.
 */
export const DropZone = React.forwardRef<HTMLDivElement, DropZoneProps>(function DropZone(
  {
    onFiles,
    onDirectory,
    label,
    activeLabel,
    description,
    disabled = false,
    disabledLabel,
    icon,
    children,
    className,
    ...props
  },
  ref,
) {
  const [depth, setDepth] = React.useState(0);
  const active = isDragActive(depth, disabled);

  // The count is nesting, not intent: it is raised only by a drag that carries
  // files, and lowered by every leave. `nextDragDepth` clamps at zero, which is
  // what keeps a stray leave from making the zone unresponsive afterwards.
  const enter = (event: React.DragEvent<HTMLDivElement>) => {
    if (!carriesFiles(event.dataTransfer?.types)) return;
    event.preventDefault();
    setDepth((current) => nextDragDepth(current, "enter"));
  };

  const over = (event: React.DragEvent<HTMLDivElement>) => {
    if (!carriesFiles(event.dataTransfer?.types)) return;
    event.preventDefault();
    // Said out loud rather than left to the browser's guess: the cursor is the
    // only feedback a refusal gets before the pointer is released.
    if (event.dataTransfer) event.dataTransfer.dropEffect = disabled ? "none" : "copy";
  };

  const leave = () => setDepth((current) => nextDragDepth(current, "leave"));

  const drop = (event: React.DragEvent<HTMLDivElement>) => {
    if (!carriesFiles(event.dataTransfer?.types)) return;
    event.preventDefault();
    setDepth((current) => nextDragDepth(current, "end"));
    if (disabled) return;

    const transfer = event.dataTransfer;
    // `items` is asked first because it is the only surface that can say
    // whether an entry is a folder, and `webkitGetAsEntry` is valid only
    // during this event — reading it later returns null.
    const entries: DroppedEntry[] = transfer.items?.length
      ? Array.from(transfer.items).map((item) => ({
          file: item.kind === "file" ? item.getAsFile() : null,
          directory: item.webkitGetAsEntry?.()?.isDirectory ?? undefined,
        }))
      : Array.from(transfer.files ?? []).map((file) => ({ file }));

    const { files, directories } = readDroppedEntries(entries);
    if (files.length) onFiles(files);
    if (directories) onDirectory?.(directories);
  };

  return (
    <div
      ref={ref}
      {...props}
      data-drag-active={active ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      onDragEnter={enter}
      onDragOver={over}
      onDragLeave={leave}
      onDrop={drop}
      className={cn(
        // `panel`, not `surface`: this box is never the outermost one. It
        // stands inside a card, a section, a popover or the notification
        // panel, which is exactly what `Alert` is — and five boxes moved
        // of this shape to `panel` on that argument. Measured before it was
        // changed: at `surface` it drew a 12px corner 12 to 16px inside
        // another 12px corner in `Popover`, `NotificationCentre` and `Card`.
        "bg-surface-sunken rounded-panel flex flex-col items-center gap-3 border border-dashed p-6 text-center transition-colors",
        // No hover treatment: the zone is not clickable, and a border that
        // reacts to a pointer resting on it promises that it is.
        active ? "border-primary bg-primary-subtle" : "border-border",
        // Solid, not faded. The dashes *are* the invitation, so withdrawing
        // them is the refusal — and fading the panel would have taken the
        // sentence explaining the refusal down with it. Measured: `opacity-60`
        // put the label at 3.98:1 and the policy line at 2.3:1 against a 4.5:1
        // bar, which is a message nobody can read saying why they cannot
        // proceed. The disabled Button inside still fades; it is a control, and
        // an inactive control is the one thing WCAG exempts.
        disabled && "border-solid",
        className,
      )}
    >
      {/* The disc keeps `bg-surface` while active rather than taking the tint:
          the zone behind it is already `bg-primary-subtle`, and a disc of the
          same colour is a disc that disappears at the moment it matters. */}
      <span
        className={cn(
          ICON_HALO,
          "bg-surface h-10 w-10",
          active ? "text-primary-strong" : "text-foreground-subtle",
        )}
      >
        {icon ?? <Upload className="h-5 w-5" aria-hidden="true" />}
      </span>
      <p
        className={cn(
          "text-theme-sm font-medium text-balance",
          active ? "text-primary-strong" : "text-foreground",
        )}
      >
        {(disabled && disabledLabel) || (active && activeLabel) || label}
      </p>
      {children}
      {description && (
        <p className="text-theme-xs text-foreground-subtle max-w-sm text-balance">{description}</p>
      )}
    </div>
  );
});
