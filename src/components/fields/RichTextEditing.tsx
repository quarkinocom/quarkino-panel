"use client";

import { useLocale } from "next-intl";
import * as React from "react";

import {
  EDITOR_FEATURES,
  type EditorAlignment,
  type EditorFeature,
  type EditorImage,
} from "@/components/ui/editor";
import EditorSurface from "@/components/ui/editor-surface";
import type { FieldControlProps } from "@/lib/forms/registry";
import { constraintsOf } from "@/lib/forms/validate";
import { sanitizeHtml } from "@/lib/html/sanitize";
import { isServed, sizeAddress, type MediaAsset } from "@/lib/media/policy";

import { asText, insertionsOf } from "./options";
import { useFieldServices } from "./services";

/**
 * What a RICHTEXT offers when its `config` does not narrow it: everything the
 * sanitiser keeps. Video is the one feature left out, because `sanitizeHtml`
 * keeps no `<video>` — an editor that offered one would be offering to lose
 * it on save.
 */
export const RICH_TEXT_FEATURES: readonly EditorFeature[] = EDITOR_FEATURES.filter(
  (feature) => feature !== "video",
);

/** How many pictures the chooser shows for one search. */
const LIBRARY_PAGE = 24;

/** The field starts this tall; long prose grows it. */
const MIN_HEIGHT = 240;

/**
 * Formatted text being written: the full editor, and this whole module is
 * loaded only when a form draws one.
 *
 * The editor is `Editor` — Tiptap, the one the catalogue lists — and the
 * small `contenteditable` that stood here with four commands is gone: two
 * editors meant two keyboards, two sets of direction rules, and a RICHTEXT
 * that could not hold the headings, tables and pictures the content around it
 * expects. **The weight is still paid only where it is used**: `RichTextField`
 * reaches this module through `next/dynamic`, and it imports the editor's
 * surface directly rather than through `Editor`'s own dynamic boundary, so
 * the editor arrives in one request rather than two in a row.
 *
 * **The sanitiser stays the boundary.** What comes in is cleaned before the
 * editor parses it, and what the editor emits is cleaned before the form
 * holds it; `RichTextView` is still what renders a value somebody only reads.
 *
 * What it reads from `config`, all of it optional and read defensively:
 *
 * | key | meaning |
 * |---|---|
 * | `features` | which of the editor's features to offer, narrowing `RICH_TEXT_FEATURES` |
 * | `alignments` | which alignments `align` offers |
 * | `insert` | pieces of text to put in from a menu (see `insertionsOf`) |
 * | `insertLabel` | what that menu is called |
 * | `maxLength` | the limit, counted on the stored markup and shown under the text |
 * | `minHeight` | how tall the editing area starts, in pixels |
 *
 * Pictures come from the field services: `library` to choose one the library
 * already has, `embed` (or, without it, `upload`) to add a new one. With none,
 * the picture control is absent rather than broken.
 */
export default function RichTextEditing({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<string>) {
  const locale = useLocale();
  const { library, upload, embed } = useFieldServices();
  const raw = asText(value);
  // Cleaned on the way in. What is already stored was written before this
  // rule existed, or by something other than this panel.
  const html = React.useMemo(() => sanitizeHtml(raw), [raw]);
  const config = field.config ?? {};

  const onSearchImages = React.useMemo(
    () =>
      library
        ? async ({ query, signal }: { query: string; signal: AbortSignal }) =>
            (await library({ query, kind: "image", limit: LIBRARY_PAGE, signal }))
              .filter((asset) => asset.kind === "IMAGE")
              .flatMap((asset) => imageOf(asset, locale) ?? [])
        : undefined,
    [library, locale],
  );
  // The address the server hands back for a document, where it has one.
  const onUploadImage = React.useMemo(
    () =>
      embed ??
      (upload
        ? async (file: File) => {
            const src = srcOf(await upload(file, {}));
            // A private file has none, and a text is read by people outside the panel.
            if (src === null) throw new Error("The file has no public address.");
            return src;
          }
        : undefined),
    [embed, upload],
  );

  return (
    <EditorSurface
      value={html}
      onChange={onChange}
      onBlur={onBlur}
      disabled={disabled}
      clean={sanitizeHtml}
      features={featuresOf(config.features)}
      alignments={alignmentsOf(config.alignments)}
      insertions={insertionsOf(field)}
      insertLabel={typeof config.insertLabel === "string" ? config.insertLabel : undefined}
      maxLength={constraintsOf(field).maxLength}
      minHeight={typeof config.minHeight === "number" ? config.minHeight : MIN_HEIGHT}
      onSearchImages={onSearchImages}
      onUploadImage={onUploadImage}
    />
  );
}

/** `config.features`, kept to the ones RICHTEXT offers at all. Every one when absent. */
function featuresOf(raw: unknown): readonly EditorFeature[] {
  if (!Array.isArray(raw)) return RICH_TEXT_FEATURES;
  return RICH_TEXT_FEATURES.filter((feature) => raw.includes(feature));
}

const ALIGNMENTS: readonly EditorAlignment[] = ["start", "center", "end", "justify"];

function alignmentsOf(raw: unknown): readonly EditorAlignment[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return ALIGNMENTS.filter((alignment) => raw.includes(alignment));
}

/**
 * The address a picture is put into prose at: the largest rendition the store
 * made, or the file itself. Exactly as the store serves it — the document is
 * read by sites and apps that never see this panel's proxy — and never built
 * here: a server that finds a file's uses by its id inside a document's text
 * names the file in its own addresses, and a rebuilt one could drop that.
 */
function srcOf(asset: MediaAsset): string | null {
  return sizeAddress(asset, "full");
}

/**
 * `null` for a private picture, which has no address to put in the text, and for
 * one the virus scanner has not cleared, whose address answers nobody.
 */
function imageOf(asset: MediaAsset, locale: string): EditorImage | null {
  const src = isServed(asset) ? srcOf(asset) : null;
  if (src === null) return null;
  const full = asset.variants?.full;
  const width = full?.width ?? asset.width ?? undefined;
  const height = full?.height ?? asset.height ?? undefined;
  return {
    id: asset.id,
    src,
    thumbnail: asset.variants?.thumb?.url ?? sizeAddress(asset, "card") ?? src,
    name: asset.originalName,
    alt: asset.altText?.[locale] ?? undefined,
    ...(width ? { width } : {}),
    ...(height ? { height } : {}),
  };
}
