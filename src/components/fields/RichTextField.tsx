"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asText } from "./options";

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
 * The editor, the sanitiser and everything that maps a field onto them, in
 * one chunk that only a drawn RICHTEXT asks for. Every form route registers
 * this field, and almost none of them has one.
 */
const RichTextEditing = dynamic(() => import("./RichTextEditing"), {
  ssr: false,
  // The editor's default height, toolbar included, drawn without importing the
  // editor's module to say so: that import is what this boundary keeps off
  // every form route.
  loading: () => <Skeleton data-slot="editor-skeleton" className="rounded-control h-72 w-full" />,
});

/**
 * RICHTEXT: the full editor while it is being written, the sanitised document
 * when it is only read. See `RichTextEditing` for what it reads from `config`.
 */
export function RichTextField(props: FieldControlProps<string>) {
  // A read-only RICHTEXT is the rendering case, and the one `security-review`
  // is about. It is a separate lazy module so a form that only reads does not
  // load a toolbar, and because the sanitiser cannot run on a server.
  if (props.field.readOnly) {
    return <RichTextView html={asText(props.value)} label={props.field.label} />;
  }
  return <RichTextEditing {...props} />;
}
