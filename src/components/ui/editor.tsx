"use client";

import dynamic from "next/dynamic";
import * as React from "react";

import { Skeleton } from "@/components/ui/skeleton";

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

export function Editor(props: EditorProps) {
  return <EditorSurface {...props} />;
}

/**
 * Shaped like the editor rather than a spinner in a box: a toolbar strip and
 * a few lines of text, so the space does not jump when the real one arrives.
 */
function EditorSkeleton() {
  return (
    <div className="border-border-strong bg-surface rounded-control overflow-hidden border">
      <div className="border-border flex gap-2 border-b p-2">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="rounded-control h-8 w-8" />
        ))}
      </div>
      <div className="space-y-3 p-4">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </div>
  );
}

export default Editor;
