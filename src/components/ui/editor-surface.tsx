"use client";

import { EditorContent, useEditor, type Editor as TiptapEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import TextAlign from "@tiptap/extension-text-align";
import { TableKit } from "@tiptap/extension-table";
import { Markdown } from "@tiptap/markdown";
import { useTranslations } from "next-intl";
import * as React from "react";

import {
  FIELD_EDGE_REST,
  FIELD_GROUP_EDGE_INVALID,
  FIELD_GROUP_FOCUS,
  useFormField,
  useFormFieldLabelId,
} from "@/components/ui/form-field";
import { cn } from "@/lib/cn";
import { BlockDirection } from "@/components/ui/editor-direction";
import { Video } from "@/components/ui/editor-video";
import { EditorToolbar } from "@/components/ui/editor-toolbar";
import {
  EDITOR_FEATURES,
  type EditorAlignment,
  type EditorFeature,
  type EditorProps,
} from "@/components/ui/editor";
import { useNonce } from "@/lib/security/nonce";

/**
 * The editor proper, loaded on demand.
 *
 * Everything heavy is in this module and nothing imports it directly —
 * `editor.tsx` pulls it in through `next/dynamic` with `ssr: false`, the same
 * arrangement `ChartCanvas` uses and for the same two reasons. ProseMirror
 * measures the DOM on mount, so a server render is work thrown away; and the
 * whole tree is about 200 KB gzipped, which no route should pay for unless it
 * has an editor on it.
 *
 * ## The value is what the caller says it is
 *
 * `format="html"` stores HTML and `format="markdown"` stores markdown. Neither
 * is the "real" one internally — Tiptap holds a ProseMirror document and both
 * are serialisations of it — so a fork picks whichever its backend wants
 * rather than converting on the way in and out of a shape the panel preferred.
 *
 * ## The font is the surface's, never the document's
 *
 * The editing surface is styled for Persian because that is what somebody is
 * typing into, and **nothing writes a font into the content**. There is no
 * font mark, no `style="font-family"`, and no toolbar control that could add
 * one. The stored value carries text and structure; whatever renders it later
 * — a website with its own type stack, an email, a PDF — is the thing that
 * decides how it looks. A CMS that ships the editor's font to its readers has
 * made every page on the site look like its admin panel.
 */
export default function EditorSurface({
  value,
  onChange,
  format = "html",
  placeholder,
  disabled,
  readOnly,
  invalid,
  minHeight = 240,
  onUploadImage,
  onUploadVideo,
  onSearchImages,
  features = EDITOR_FEATURES,
  alignments = ALL_ALIGNMENTS,
  clean,
  maxLength,
  insertions,
  insertLabel,
  className,
  onBlur,
  ...props
}: EditorProps) {
  const t = useTranslations("editor");
  const field = useFormField({ role: "textbox" });
  const labelId = useFormFieldLabelId();
  const isInvalid = Boolean(invalid || field["aria-invalid"]);
  const countId = React.useId();

  // Held in a ref so the extension list below never depends on it: rebuilding
  // the editor on every keystroke would lose the selection, and losing the
  // selection mid-sentence is the defect people describe as "it jumps".
  const emit = React.useRef(onChange);
  const tidy = React.useRef(clean);
  // Assigned in an effect, not during render: React's compiler forbids
  // touching a ref while rendering, and it is right to — a render that writes
  // to a ref is a render with a side effect, which is the thing concurrent
  // rendering is allowed to throw away and repeat.
  React.useEffect(() => {
    emit.current = onChange;
    tidy.current = clean;
  });
  /**
   * What this editor last said its value was.
   *
   * With a `clean` the emitted value is not what the editor holds — a
   * sanitiser drops a table's column widths, for one — so "is the incoming
   * value different from mine?" would answer yes after every keystroke and
   * write the document back, caret and all. The editor's own last word is
   * never a reset.
   */
  const said = React.useRef<string | null>(null);
  /**
   * The value the document was last loaded from: the one it mounted with, then
   * each reset. The editor normalises what it is given — a picture inside a
   * paragraph is lifted out of it — so comparing an unchanged value with the
   * editor's own serialisation would call it different and load it again.
   * Cleared by the first edit, so a value set back to it still lands.
   */
  const received = React.useRef<string | null>(value);

  // A feature is a schema decision, so the list is read once, on mount. A
  // caller that changes it remounts the editor with a `key`, which is honest
  // about what happens to the document.
  const [allowed] = React.useState(() => new Set<EditorFeature>(features));
  const [aligned] = React.useState(() => [...alignments]);
  const has = (feature: EditorFeature) => allowed.has(feature);

  const nonce = useNonce();
  const editor = useEditor({
    // Tiptap writes ProseMirror's own `<style>` into the page, and the content
    // security policy refuses one without this response's nonce.
    injectNonce: nonce,
    // The value only ever comes *in* on mount and on a deliberate reset (see
    // the effect below). Feeding it back on every change would fight the
    // editor for control of its own document.
    content: value,
    // The extension needs telling what it is being handed; without it a
    // markdown string is parsed as HTML and arrives as one long paragraph
    // with the asterisks still in it.
    contentType: format === "markdown" ? "markdown" : "html",
    editable: !disabled && !readOnly,
    // ProseMirror renders on the client only; saying so here as well as in the
    // dynamic import stops React complaining about the first paint.
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        // The markdown input rules people expect from typing: `## `, `- `,
        // `1. `, `> `, `**bold**`, `` `code` ``. They come from StarterKit,
        // which is most of what "markdown support" means to somebody using a
        // WYSIWYG rather than writing a file.
        link: false,
        // A feature that is off is out of the schema, not merely out of the
        // toolbar: otherwise a paste or a typed `## ` brings back what the
        // store will drop.
        ...(has("bold") ? {} : { bold: false }),
        ...(has("italic") ? {} : { italic: false }),
        ...(has("strike") ? {} : { strike: false }),
        ...(has("code") ? {} : { code: false }),
        ...(has("code-block") ? {} : { codeBlock: false }),
        ...(has("headings") ? {} : { heading: false }),
        ...(has("quote") ? {} : { blockquote: false }),
        ...(has("divider") ? {} : { horizontalRule: false }),
        ...(has("lists")
          ? {}
          : { bulletList: false, orderedList: false, listItem: false, listKeymap: false }),
      }),
      ...(has("link")
        ? [
            Link.configure({
              openOnClick: false,
              // `security-review`: an editor that will happily make a
              // `javascript:` link is an editor that ships one.
              protocols: ["http", "https", "mailto", "tel"],
              HTMLAttributes: { rel: "noopener noreferrer nofollow" },
            }),
          ]
        : []),
      ...(has("align")
        ? [
            TextAlign.configure({
              types: ["heading", "paragraph"],
              // **Logical, not physical.** `a11y-rtl` is firm that the base is
              // direction-agnostic, and `text-align: left` in a Persian
              // paragraph is the mirrored-wrong screen that rule exists to
              // prevent. `start` and `end` are real CSS values and they follow
              // the block's own `dir`.
              alignments: aligned,
              // **No `defaultAlignment`.** The extension writes the style
              // whenever the attribute is truthy, so naming a default put
              // `style="text-align: start"` on *every* paragraph in the stored
              // document — noise a backend keeps forever, and a fork's website
              // then has to strip. Left null, an unaligned paragraph carries
              // nothing and inherits `start` from its own direction.
            }),
          ]
        : []),
      ...(has("table")
        ? [
            TableKit.configure({
              table: { resizable: true, HTMLAttributes: { class: "editor-table" } },
            }),
          ]
        : []),
      ...(has("image") ? [Image.configure({ inline: false, allowBase64: false })] : []),
      ...(has("video") ? [Video] : []),
      ...(has("direction") ? [BlockDirection] : []),
      Markdown,
    ],
    editorProps: {
      attributes: {
        // `role="textbox"` and `aria-multiline` are what make this announce as
        // an editable region rather than as a div somebody can type in.
        role: "textbox",
        "aria-multiline": "true",
        // Named by the field's own label when it has one — the words a
        // sighted operator reads beside it — and by the placeholder or the
        // generic word only when it stands alone. A `<label for>` cannot
        // name a `contenteditable`, so the reference is written out.
        ...(labelId ? { "aria-labelledby": labelId } : { "aria-label": placeholder ?? t("label") }),
        ...(field.id ? { id: field.id } : {}),
        ...describedBy(field["aria-describedby"], maxLength ? countId : undefined),
        ...(isInvalid ? { "aria-invalid": "true" } : {}),
        ...(field["aria-required"] ? { "aria-required": "true" } : {}),
        ...(readOnly ? { "aria-readonly": "true" } : {}),
        class: "editor-surface",
      },
    },
    // What the document says before anybody has touched it. A transaction
    // that leaves the serialisation where it was — a toggle of editability,
    // a trailing paragraph the schema appends — is not a change, and an
    // untouched field must not become a dirty one by being drawn.
    onCreate: ({ editor: instance }) => {
      said.current = serialise(instance, format, tidy.current);
    },
    onUpdate: ({ editor: instance }) => {
      const next = serialise(instance, format, tidy.current);
      if (next === said.current) return;
      said.current = next;
      received.current = null;
      emit.current(next);
    },
  });

  /**
   * Take the value from outside only when it genuinely differs from what the
   * editor already holds.
   *
   * Without the comparison this is a loop: `onUpdate` emits, the parent
   * re-renders with the new value, the effect writes it back, the write moves
   * the caret to the end. With it, a real reset — loading a different record
   * into the same editor — still lands.
   */
  React.useEffect(() => {
    if (!editor) return;
    if (value === received.current || value === said.current) return;
    received.current = value;
    if (serialise(editor, format, tidy.current) === value) return;
    editor.commands.setContent(value, {
      emitUpdate: false,
      contentType: format === "markdown" ? "markdown" : "html",
    });
    said.current = serialise(editor, format, tidy.current);
  }, [editor, value, format]);

  React.useEffect(() => {
    const editable = !disabled && !readOnly;
    // Without `false` Tiptap announces an update for the toggle itself, and
    // the field would report a change nobody made.
    if (editor && editor.isEditable !== editable) editor.setEditable(editable, false);
  }, [editor, disabled, readOnly]);

  const length = (value ?? "").length;
  return (
    <div>
      <div
        {...props}
        onBlur={(event) => {
          // Only when the focus leaves the whole editor, toolbar included:
          // reaching for the bold button is not leaving the field.
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onBlur?.(event);
        }}
        className={cn(
          "bg-surface rounded-control overflow-hidden border",
          FIELD_GROUP_FOCUS,
          // The field's invalid edge, which keeps its colour while the operator
          // is inside fixing it. `border-danger` alone went back to the focus
          // colour on focus, the drift closed for the other fields.
          isInvalid ? FIELD_GROUP_EDGE_INVALID : FIELD_EDGE_REST,
          disabled && "pointer-events-none opacity-60",
          className,
        )}
      >
        {editor && !readOnly && (
          <EditorToolbar
            editor={editor}
            disabled={disabled}
            features={allowed}
            alignments={aligned}
            onUploadImage={onUploadImage}
            onUploadVideo={onUploadVideo}
            onSearchImages={onSearchImages}
            insertions={insertions}
            insertLabel={insertLabel}
          />
        )}
        <EditorContent editor={editor} style={{ minHeight }} />
      </div>
      {maxLength !== undefined && <LengthCount id={countId} length={length} max={maxLength} />}
    </div>
  );
}

const ALL_ALIGNMENTS: readonly EditorAlignment[] = ["start", "center", "end", "justify"];

/** The share of the limit left at which the count starts being said aloud. */
const NEAR = 0.1;

/**
 * The count under the text, in the same words and the same rule as
 * `Textarea`'s: read with the field on focus, and said as it changes only
 * near the limit, because a live count on every keystroke talks over the
 * typing it is counting.
 */
function LengthCount({ id, length, max }: { id: string; length: number; max: number }) {
  const t = useTranslations("textarea");
  const left = max - length;
  const near = left <= Math.ceil(max * NEAR);
  return (
    <>
      <p
        id={id}
        className={cn(
          "text-theme-xs mt-1.5 text-end tabular-nums",
          left < 0 ? "text-danger-strong" : near ? "text-warning-strong" : "text-foreground-subtle",
        )}
      >
        {t("count", { count: length, max })}
      </p>
      <span aria-live="polite" className="sr-only">
        {near ? t("remaining", { count: Math.max(0, left) }) : ""}
      </span>
    </>
  );
}

function describedBy(...ids: (string | undefined)[]): { "aria-describedby"?: string } {
  const joined = ids.filter(Boolean).join(" ");
  return joined ? { "aria-describedby": joined } : {};
}

/** Empty paragraphs at the very end of the document, whatever they carry. */
const TRAILING_EMPTY = /(?:<p(?:\s[^>]*)?><\/p>)+$/;

/**
 * One place that knows which serialisation the caller asked for — and that an
 * empty document is the empty string, not `<p></p>`. A required field
 * otherwise passed with nothing in it, because the markup of nothing is not
 * nothing.
 */
function serialise(
  editor: TiptapEditor,
  format: "html" | "markdown",
  clean: ((html: string) => string) | undefined,
): string {
  if (editor.isEmpty) return "";
  const raw =
    format === "markdown"
      ? editor.getMarkdown()
      : // The schema keeps an empty paragraph after a closing list, table or
        // picture so the caret has somewhere to go. It is the editor's, not
        // the text's, and stored it would grow a blank line on every save.
        editor.getHTML().replace(TRAILING_EMPTY, "");
  return clean ? clean(raw) : raw;
}
