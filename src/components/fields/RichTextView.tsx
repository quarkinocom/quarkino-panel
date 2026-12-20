"use client";

import * as React from "react";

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
export default function RichTextView({ html, label }: { html: string; label: string }) {
  const safe = React.useMemo(() => sanitizeHtml(html), [html]);
  return (
    <div
      aria-label={label}
      className="text-theme-sm text-foreground [&_ol]:list-decimal [&_ol]:ps-6 [&_ul]:list-disc [&_ul]:ps-6"
      dangerouslySetInnerHTML={{ __html: safe }}
    />
  );
}
