"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Skeleton } from "@/components/ui/skeleton";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asText } from "./options";

/**
 * Loaded when the field mounts, never with the route.
 *
 * `performance-budget` requires every heavy thing to be `dynamic()`-imported,
 * and an editor is heavy even when it is small: a form with no RICHTEXT field
 * should not pay for one, and most forms have none.
 *
 * `ssr: false` because the editor is a `contenteditable` that reads and writes
 * the DOM directly — there is nothing for a server to render, and rendering a
 * shell that hydrates into different markup is a mismatch for no benefit.
 */
const RichTextEditor = dynamic(() => import("./RichTextEditor"), {
  ssr: false,
  loading: () => <Skeleton className="rounded-control h-40 w-full" />,
});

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

export function RichTextField({
  field,
  value,
  onChange,
  onBlur,
  disabled,
}: FieldControlProps<string>) {
  const t = useTranslations("forms.richtext");
  const html = asText(value);

  // A read-only RICHTEXT is the rendering case, and the one `security-review`
  // is about. It is a separate lazy module so a form that only reads does not
  // load a toolbar, and because the sanitiser cannot run on a server.
  if (field.readOnly) {
    return <RichTextView html={html} label={field.label} />;
  }

  return (
    <RichTextEditor
      value={html}
      onChange={onChange}
      onBlur={onBlur}
      disabled={disabled}
      label={field.label || t("toolbar")}
    />
  );
}
