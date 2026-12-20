/**
 * The half of a drop zone that can be silently wrong.
 *
 * Split out for the reason `editor-direction.ts` and `status-readout-side.ts`
 * were: jsdom lays nothing out and dispatches no real drag, so a decision left
 * inside the component is a decision no test in this repo can hold. Everything
 * here is a function of values the DOM handed over, which means every way of
 * being wrong can be fed to it as a plain object.
 *
 * There are three such decisions and each has already been a defect somewhere:
 * whether a drag is carrying files at all, how deep the pointer is nested, and
 * what survives a drop.
 */

/** What one drag event does to the nesting count. */
export type DragSignal = "enter" | "leave" | "end";

/**
 * Whether a drag is carrying files at all.
 *
 * The source block lit its zone up on `isDragActive` alone, so dragging
 * *selected text* over it made it glow and then accept nothing. `types`
 * carries `"Files"` only when the drag has files in it, and that is the only
 * thing worth reacting to.
 *
 * `ArrayLike` rather than `string[]` because `DataTransfer.types` is a live
 * list in older engines, and `.includes` is not on it.
 */
export function carriesFiles(types: ArrayLike<string> | null | undefined): boolean {
  if (!types) return false;
  for (let index = 0; index < types.length; index += 1) {
    if (types[index] === "Files") return true;
  }
  return false;
}

/**
 * The nesting count after one signal, and never below zero.
 *
 * `dragenter` and `dragleave` fire once per element the pointer crosses, so a
 * zone with an icon, a label and a button reports four leaves for one exit.
 * Counting is the fix, and the clamp is the half that gets forgotten: a
 * `dragleave` can arrive with no `dragenter` of its own — the drag began
 * inside the zone, or the pointer left the window while the count was already
 * zero — and a count that goes to −1 needs *two* enters before the zone ever
 * lights up again. That reads as a drop zone that works intermittently.
 */
export function nextDragDepth(depth: number, signal: DragSignal): number {
  if (signal === "end") return 0;
  if (signal === "enter") return Math.max(0, depth) + 1;
  return Math.max(0, depth - 1);
}

/**
 * Whether the zone should show itself as a target.
 *
 * `disabled` is checked here rather than at the call site because it can
 * become true *during* a drag — a field reaches `maxFiles` while a file is
 * over it — and a zone that stays lit while it has stopped accepting is an
 * offer that will not be honoured.
 */
export function isDragActive(depth: number, disabled: boolean): boolean {
  return !disabled && depth > 0;
}

/** One thing the platform reported inside a drop. */
export interface DroppedEntry {
  /** The file, or `null` where the item was not a file at all. */
  file: File | null;
  /**
   * Whether the platform said this is a directory. `undefined` where it could
   * not be asked — `webkitGetAsEntry` is absent, or the drop arrived as a bare
   * `FileList`.
   */
  directory?: boolean;
}

export interface DropReading {
  /** What may be handed on. Nothing here has checked it against a policy. */
  files: File[];
  /** How many folders were dropped. Nothing inside them was read. */
  directories: number;
}

/**
 * What survives a drop.
 *
 * A folder is the case worth being explicit about. `dataTransfer.files`
 * flattens nothing, so a dropped folder arrives as a single entry with an
 * empty `type` and a size of a few kilobytes — which then fails a size or an
 * extension check and tells the operator their folder is the wrong *file
 * type*. Counted separately here so the caller can say the true thing instead.
 *
 * Walking into the folder is what `react-dropzone`'s `file-selector` is for,
 * and it is 11 KB gzipped of FileSystem-entry traversal for a capability no
 * upload policy in either backend asks for: `maxFiles` is a count.
 */
export function readDroppedEntries(entries: readonly DroppedEntry[]): DropReading {
  const files: File[] = [];
  let directories = 0;
  for (const entry of entries) {
    if (entry.directory) {
      directories += 1;
      continue;
    }
    if (entry.file) files.push(entry.file);
  }
  return { files, directories };
}
