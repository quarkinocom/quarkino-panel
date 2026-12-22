"use client";

import dynamic from "next/dynamic";
import { useLocale } from "next-intl";
import * as React from "react";

import {
  EDITOR_FEATURES,
  Editor,
  type EditorAlignment,
  type EditorFeature,
  type EditorImage,
} from "@/components/ui/editor";
import { Skeleton } from "@/components/ui/skeleton";
import type { FieldControlProps } from "@/lib/forms/registry";
import { constraintsOf } from "@/lib/forms/validate";
import { sanitizeHtml } from "@/lib/html/sanitize";
import type { MediaAsset } from "@/lib/media/policy";

import { asText, insertionsOf } from "./options";
import { useFieldServices } from "./services";

/**
 * Also `ssr: false`, and not only to save weight.
 *
 * `sanitizeHtml` needs `DOMParser`, which Node does not have, so on a server
 * it returns the empty string — and React does not patch
 * `dangerouslySetInnerHTML` during hydration, so that empty string stayed on
 * screen. The field rendered its label and nothing else, silently, and only a
 * rendered page showed it.
 */
const RichTextView = dynamic(() => import("./RichTextView"), {
  ssr: false,
  loading: () => <Skeleton className="rounded-control h-20 w-full" />,
});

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
 * Formatted text: the full editor, loaded only when a form draws one.
 *
 * The editor is `Editor` — Tiptap, the one the catalogue lists — and the
 * small `contenteditable` that stood here with four commands is gone: two
 * editors meant two keyboards, two sets of direction rules, and a RICHTEXT
 * that could not hold the headings, tables and pictures the content around it
 * expects. **The weight is still paid only where it is used**: `Editor` is a
 * placeholder plus a `next/dynamic` import, so a form with no RICHTEXT never
 * fetches ProseMirror, and one with a RICHTEXT fetches it when the field
 * mounts.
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
 * already has, `upload` to add a new one. With neither, the picture control is
 * absent rather than broken.
 */
export function RichTextField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<string>) {
  const locale = useLocale();
  const { library, upload } = useFieldServices();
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
              .map((asset) => imageOf(asset, locale))
        : undefined,
    [library, locale],
  );
  const onUploadImage = React.useMemo(
    () => (upload ? async (file: File) => srcOf(await upload(file, {})) : undefined),
    [upload],
  );

  // A read-only RICHTEXT is the rendering case, and the one `security-review`
  // is about. It is a separate lazy module so a form that only reads does not
  // load a toolbar, and because the sanitiser cannot run on a server.
  if (field.readOnly) {
    return <RichTextView html={raw} label={field.label} />;
  }

  return (
    <Editor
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
 * read by sites and apps that never see this panel's proxy.
 */
function srcOf(asset: MediaAsset): string {
  return asset.variants?.full?.url ?? asset.url;
}

function imageOf(asset: MediaAsset, locale: string): EditorImage {
  const full = asset.variants?.full;
  const width = full?.width ?? asset.width ?? undefined;
  const height = full?.height ?? asset.height ?? undefined;
  return {
    id: asset.id,
    src: srcOf(asset),
    thumbnail: asset.variants?.thumb?.url ?? asset.variants?.card?.url ?? asset.url,
    name: asset.originalName,
    alt: asset.altText?.[locale] ?? undefined,
    ...(width ? { width } : {}),
    ...(height ? { height } : {}),
  };
}
