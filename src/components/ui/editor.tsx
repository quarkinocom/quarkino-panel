"use client";

import dynamic from "next/dynamic";
import * as React from "react";

import { Skeleton } from "@/components/ui/skeleton";

/**
 * What the toolbar offers and what the document may hold, one name each.
 *
 * A feature left out is gone from both: its control is not drawn **and** its
 * node or mark is not in the schema, so a paste cannot bring it in either.
 * That is the point of naming them — a store that keeps a narrower list than
 * the editor can write would otherwise drop the operator's work on save,
 * silently, and the editor would go on offering it.
 */
export type EditorFeature =
  | "bold"
  | "italic"
  | "strike"
  | "code"
  | "headings"
  | "lists"
  | "quote"
  | "divider"
  | "code-block"
  | "link"
  | "table"
  | "image"
  | "video"
  | "align"
  | "direction";

/** Every feature: what the editor offers when nobody narrows it. */
export const EDITOR_FEATURES: readonly EditorFeature[] = [
  "bold",
  "italic",
  "strike",
  "code",
  "headings",
  "lists",
  "quote",
  "divider",
  "code-block",
  "link",
  "table",
  "image",
  "video",
  "align",
  "direction",
];

export type EditorAlignment = "start" | "center" | "end" | "justify";

/** One picture somebody can choose from a library the caller searches. */
export interface EditorImage {
  id: string;
  /** What goes into the document, exactly as the caller's store serves it. */
  src: string;
  /** A smaller rendition for the grid. `src` when there is none. */
  thumbnail?: string;
  /** What the grid calls it — a file name, a title. */
  name: string;
  /** The description already written for it, offered as the alternative text. */
  alt?: string;
  width?: number;
  height?: number;
}

/** A piece of text the operator puts in from a menu rather than typing it from memory. */
export interface EditorInsertion {
  key: string;
  /** What the menu says. */
  label: string;
  /** What lands at the caret. */
  text: string;
  /** A quieter second line, read after the label: what a value looks like, say. */
  description?: string;
}

export interface EditorProps extends Omit<React.ComponentPropsWithoutRef<"div">, "onChange"> {
  /** HTML or markdown, per `format`. */
  value: string;
  onChange: (value: string) => void;
  /**
   * What `value` is, in and out.
   *
   * Neither is the editor's "real" format — it holds a ProseMirror document
   * and both are serialisations of it — so a fork stores whichever its backend
   * wants instead of converting through a shape the panel preferred.
   */
  format?: "html" | "markdown";
  /** Also the editing region's accessible name when there is no label. */
  placeholder?: string;
  disabled?: boolean;
  /** Read-only hides the toolbar: a control that cannot act should not be drawn. */
  readOnly?: boolean;
  invalid?: boolean;
  /** The editor grows past this; it never starts smaller. */
  minHeight?: number;
  /**
   * Where an image goes when somebody picks one. **The base names no
   * endpoint**, so without this the image control is absent rather than
   * broken — the same rule the notification bell follows.
   */
  onUploadImage?: (file: File) => Promise<string>;
  onUploadVideo?: (file: File) => Promise<string>;
  /**
   * Pictures already in a library, searched by the caller. With it the image
   * control opens a chooser that browses them as well as taking a new file;
   * the base names no endpoint here either.
   */
  onSearchImages?: (args: { query: string; signal: AbortSignal }) => Promise<EditorImage[]>;
  /** What the toolbar offers and the document may hold. Every feature when omitted. */
  features?: readonly EditorFeature[];
  /** Which alignments `align` offers. All four logical ones when omitted. */
  alignments?: readonly EditorAlignment[];
  /**
   * Applied to every value the editor emits, and to what it compares an
   * incoming value with. The caller's sanitiser goes here, so the boundary is
   * the caller's and the editor never decides what is safe.
   */
  clean?: (html: string) => string;
  /**
   * The most the stored value may hold, counted as the caller stores it —
   * markup included, when the store measures markup. Shown as a count under
   * the text, and said aloud as the limit nears.
   */
  maxLength?: number;
  /** Text put in from a menu at the caret: placeholders, signatures, anything fixed. */
  insertions?: readonly EditorInsertion[];
  /** What the menu of `insertions` is called. "Insert" when omitted. */
  insertLabel?: string;
}

/**
 * A rich text editor: headings, lists, quotes, code, links, tables, images and
 * video, in either direction.
 *
 * Built on Tiptap 3 (ProseMirror), MIT, with the table, image, link and
 * markdown extensions — all of them free, which was the first thing checked
 * rather than assumed. Two things it does not take from the library: a video
 * node, which Tiptap does not ship, and per-block text direction, which is the
 * half of RTL a `dir` on the container cannot do.
 *
 * **Loaded on demand.** The whole tree is around 200 KB gzipped, so it comes
 * in through `next/dynamic` and no route pays for it unless it has an editor
 * on it — the same arrangement `ChartCanvas` uses for ApexCharts, and for the
 * same reason `performance-budget` gives.
 *
 * **The font is the surface's, not the document's.** Somebody typing Persian
 * gets Vazirmatn to type into, and nothing writes a font into the content:
 * there is no font mark, no inline `font-family`, and no control that could
 * add one. What is stored is text and structure; whatever renders it later
 * decides how it looks. A CMS that shipped the editor's font to its readers
 * would make every page on the site look like its admin panel.
 */
const EditorSurface = dynamic(() => import("@/components/ui/editor-surface"), {
  ssr: false,
  loading: () => <EditorSkeleton />,
});

/**
 * The height the skeleton holds, handed down through context because
 * `next/dynamic`'s `loading` is given no props of the component it stands in
 * for. Without it the placeholder was one fixed size and the page jumped when
 * an editor of another height arrived.
 */
const SkeletonShape = React.createContext<{ minHeight: number; toolbar: boolean }>({
  minHeight: 240,
  toolbar: true,
});

export function Editor(props: EditorProps) {
  const shape = React.useMemo(
    () => ({ minHeight: props.minHeight ?? 240, toolbar: !props.readOnly }),
    [props.minHeight, props.readOnly],
  );
  return (
    <SkeletonShape.Provider value={shape}>
      <EditorSurface {...props} />
    </SkeletonShape.Provider>
  );
}

/**
 * Shaped like the editor rather than a spinner in a box: a toolbar strip and
 * a few lines of text, at the height the editor will take, so the space does
 * not jump when the real one arrives.
 */
export function EditorSkeleton() {
  const { minHeight, toolbar } = React.useContext(SkeletonShape);
  return (
    <div
      data-slot="editor-skeleton"
      className="border-border-strong bg-surface rounded-control overflow-hidden border"
    >
      {toolbar && (
        <div className="border-border bg-surface-sunken flex gap-2 border-b p-1.5">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="rounded-control size-8" />
          ))}
        </div>
      )}
      <div className="space-y-3 p-4" style={{ minHeight }}>
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </div>
  );
}

export default Editor;
