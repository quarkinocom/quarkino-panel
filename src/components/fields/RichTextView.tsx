"use client";

import { useLocale } from "next-intl";
import * as React from "react";

import { isLocale, localeDirection } from "@/i18n/config";
import { sanitizeHtml } from "@/lib/html/sanitize";

/**
 * Server-supplied HTML, rendered through the allowlist.
 *
 * This is the **rendering** case, and it is the one `security-review` is
 * actually about: RICHTEXT is the single most likely stored-XSS vector in
 * Quarkino, and a hostile value can arrive from a database seeded years ago
 * or from an API client. The editor was never the boundary; this is.
 *
 * Its own module so it can be loaded without the toolbar, and **client-only**,
 * which took a rendered page to see. `sanitizeHtml` needs `DOMParser` — the
 * browser's own parser, deliberately, because anything that disagrees with it
 * is a gap an attacker can aim at — and Node has none, so on the server it
 * returns the empty string. React does not patch `dangerouslySetInnerHTML`
 * during hydration, so the empty server markup simply stayed: the field
 * rendered its label and nothing else.
 *
 * The fix is to not render it on the server at all. The alternative — emitting
 * unsanitised HTML server-side so there is no flicker — trades a breach for a
 * flicker.
 */
export default function RichTextView({ html, label }: { html: string; label?: string }) {
  const safe = React.useMemo(() => sanitizeHtml(html), [html]);
  const locale = useLocale();
  return (
    <div
      // The page's direction, as the editor writes it. A holder that guesses it
      // from the first letter (`dir="auto"`) turns a Persian text that opens on
      // a Latin word to the left, lists and all; each paragraph still finds its
      // own direction from its own words.
      dir={isLocale(locale) ? localeDirection[locale] : undefined}
      // A group, so the name it is given is one a screen reader may say: a
      // bare `div` is not allowed a name at all. Without a label — a fact
      // list already names its value — it is just the text.
      {...(label ? { role: "group", "aria-label": label } : {})}
      // The prose rules the editor uses, so what was written reads the way it
      // looked while it was being written.
      className="rich-text text-theme-sm"
      dangerouslySetInnerHTML={{ __html: safe }}
    />
  );
}
