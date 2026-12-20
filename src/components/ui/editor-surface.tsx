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
} from "@/components/ui/form-field";
import { cn } from "@/lib/cn";
import { TextDirection } from "@/components/ui/editor-direction";
import { Video } from "@/components/ui/editor-video";
import { EditorToolbar } from "@/components/ui/editor-toolbar";
import type { EditorProps } from "@/components/ui/editor";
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
  className,
  ...props
}: EditorProps) {
  const t = useTranslations("editor");
  const field = useFormField({ role: "textbox" });

  // Held in a ref so the extension list below never depends on it: rebuilding
  // the editor on every keystroke would lose the selection, and losing the
  // selection mid-sentence is the defect people describe as "it jumps".
  const emit = React.useRef(onChange);
  // Assigned in an effect, not during render: React's compiler forbids
  // touching a ref while rendering, and it is right to — a render that writes
  // to a ref is a render with a side effect, which is the thing concurrent
  // rendering is allowed to throw away and repeat.
  React.useEffect(() => {
    emit.current = onChange;
  });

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
      }),
      Link.configure({
        openOnClick: false,
        // `security-review`: an editor that will happily make a
        // `javascript:` link is an editor that ships one.
        protocols: ["http", "https", "mailto", "tel"],
        HTMLAttributes: { rel: "noopener noreferrer nofollow" },
      }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
        // **Logical, not physical.** `a11y-rtl` is firm that the base is
        // direction-agnostic, and `text-align: left` in a Persian paragraph is
        // the mirrored-wrong screen that rule exists to prevent. `start` and
        // `end` are real CSS values and they follow the block's own `dir`.
        alignments: ["start", "center", "end", "justify"],
        // **No `defaultAlignment`.** The extension writes the style whenever
        // the attribute is truthy, so naming a default put
        // `style="text-align: start"` on *every* paragraph in the stored
        // document — noise a backend keeps forever, and a fork's website then
        // has to strip. Left null, an unaligned paragraph carries nothing and
        // inherits `start` from its own direction, which is what it wanted.
      }),
      TableKit.configure({
        table: { resizable: true, HTMLAttributes: { class: "editor-table" } },
      }),
      Image.configure({ inline: false, allowBase64: false }),
      Video,
      TextDirection,
      Markdown,
    ],
    editorProps: {
      attributes: {
        // `role="textbox"` and `aria-multiline` are what make this announce as
        // an editable region rather than as a div somebody can type in.
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": placeholder ?? t("label"),
        ...(field["aria-describedby"] ? { "aria-describedby": field["aria-describedby"] } : {}),
        ...(invalid || field["aria-invalid"] ? { "aria-invalid": "true" } : {}),
        class: "editor-surface",
      },
    },
    onUpdate: ({ editor: instance }) => {
      emit.current(read(instance, format));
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
    if (read(editor, format) === value) return;
    editor.commands.setContent(value, {
      emitUpdate: false,
      contentType: format === "markdown" ? "markdown" : "html",
    });
  }, [editor, value, format]);

  React.useEffect(() => {
    editor?.setEditable(!disabled && !readOnly);
  }, [editor, disabled, readOnly]);

  return (
    <div
      {...props}
      className={cn(
        "bg-surface rounded-control overflow-hidden border",
        FIELD_GROUP_FOCUS,
        // The field's invalid edge, which keeps its colour while the operator
        // is inside fixing it. `border-danger` alone went back to the focus
        // colour on focus, the drift closed for the other fields.
        invalid ? FIELD_GROUP_EDGE_INVALID : FIELD_EDGE_REST,
        disabled && "pointer-events-none opacity-60",
        className,
      )}
    >
      {editor && !readOnly && (
        <EditorToolbar
          editor={editor}
          disabled={disabled}
          onUploadImage={onUploadImage}
          onUploadVideo={onUploadVideo}
        />
      )}
      <EditorContent editor={editor} style={{ minHeight }} />
    </div>
  );
}

/** One place that knows which serialisation the caller asked for. */
function read(editor: TiptapEditor, format: "html" | "markdown"): string {
  return format === "markdown" ? editor.getMarkdown() : editor.getHTML();
}
