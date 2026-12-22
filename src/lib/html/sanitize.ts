/**
 * The allowlist a `RICHTEXT` value is rendered through.
 *
 * `security-review` names this the single most likely stored-XSS vector in
 * Quarkino, because both user-generated content and CMS content flow through
 * it — and it is about **rendering**, not editing. A hostile value can arrive
 * from a database seeded years ago, from an API client, or from an operator
 * pasting markup; the editor is not the boundary and never was.
 *
 * The module splits deliberately. The **policy** below — which tags, which
 * attributes, which URLs — is pure, and it is where every real bypass lives:
 * scheme tricks, event handlers, `srcdoc`, `data:`. It is tested in Node
 * against hostile payloads. The **walk** that applies it needs a `DOMParser`,
 * which Node does not have, so that half is verified in a browser. Saying so
 * is better than implying a unit test covers a DOM it cannot construct.
 *
 * An allowlist throughout. A blocklist is a list of the attacks somebody
 * thought of.
 */

/**
 * Tags that can carry text and structure and nothing else.
 *
 * No `<style>` (CSS can load and position things), no `<svg>` (a script
 * container — and `SVG` is one of the four kinds the upload policy can
 * permit), no `<iframe>`, no `<form>`, no `<input>`, no `<object>`, `<embed>`,
 * `<video>` or `<audio>`: none of them is prose, and each is a way to make a
 * request or run something.
 */
export const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "code",
  "pre",
  "blockquote",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "a",
  "img",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "span",
  "div",
  "hr",
  // The rest of what the backend's own rich-text allow-list keeps
  // (`sanitize-html`'s defaults there), so a value written elsewhere — an
  // import, a translation, an API client — is shown as it is stored rather
  // than with its edits and asides quietly unwrapped.
  "del",
  "ins",
  "sub",
  "sup",
  "mark",
  "small",
  "abbr",
  "cite",
  "q",
  "bdi",
  "bdo",
  "kbd",
  "samp",
  "var",
  "dl",
  "dt",
  "dd",
  "figure",
  "figcaption",
  "caption",
  "tfoot",
]);

/**
 * Attributes, per tag. Anything not named here is dropped.
 *
 * There is no global "allow `class`": a class from a hostile document can
 * borrow the panel's own utilities to cover the screen with an invisible
 * overlay, which is a clickjack in one attribute. `href`, `src` and `srcset`
 * additionally have to survive `isSafeUrl`.
 */
export const ALLOWED_ATTRIBUTES: Record<string, Set<string>> = {
  a: new Set(["href", "title", "rel", "target"]),
  img: new Set(["src", "alt", "title", "width", "height", "loading"]),
  ol: new Set(["start", "reversed", "type"]),
  th: new Set(["colspan", "rowspan", "scope"]),
  td: new Set(["colspan", "rowspan"]),
};

/**
 * Attributes any allowed tag may carry, each held to the values it can mean.
 *
 * These are the writer's, and dropping them loses what was written: `dir` is
 * how a Persian paragraph quoting English stays the right way round, and
 * `text-align` is how an editor centres a line. The backend keeps all three
 * (`dir`, `lang`, and `style` limited to `text-align`), so a sanitiser that
 * removed them here would make the panel the place an operator's formatting
 * silently disappears.
 *
 * Each is checked by value, not only by name, because the name alone is not
 * the safety argument. `style` above all: it is admitted **only** as a single
 * `text-align` declaration, and the walk below rewrites it to that one
 * declaration, so nothing else a hostile string carries ever reaches the page.
 */
const GLOBAL_ATTRIBUTES: Record<string, (value: string) => boolean> = {
  dir: (value) => /^(ltr|rtl|auto)$/i.test(value.trim()),
  lang: (value) => /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(value.trim()),
  style: (value) => textAlignOf(value) !== null,
};

/** The alignments the backend keeps, logical and physical. */
const ALIGNMENTS = new Set(["left", "right", "center", "justify", "start", "end"]);

/**
 * The alignment a `style` attribute asks for, or `null` when it asks for
 * anything else at all.
 *
 * Deliberately strict: one declaration, `text-align`, one keyword. A style
 * that also positions, colours or sizes something is refused whole rather
 * than trimmed, because trimming CSS means parsing it, and a parser that
 * disagrees with the browser's is the gap.
 */
export function textAlignOf(style: string): string | null {
  const match = /^\s*text-align\s*:\s*([a-z]+)\s*;?\s*$/i.exec(style);
  const value = match?.[1]?.toLowerCase();
  return value && ALIGNMENTS.has(value) ? value : null;
}

/** What one per-tag attribute may hold, where the value matters. */
const VALUE_RULES: Record<string, (value: string) => boolean> = {
  loading: (value) => /^(lazy|eager)$/i.test(value),
  start: (value) => /^-?\d{1,9}$/.test(value.trim()),
  type: (value) => /^[1aAiI]$/.test(value.trim()),
};

/** Schemes a link or an image may use. `data:` is absent on purpose. */
const SAFE_SCHEMES = new Set(["http:", "https:", "mailto:", "tel:"]);

/** Control characters, spaces and zero-width marks — how a scheme check is defeated. */
const INVISIBLE = /[\u0000-\u0020\u007f\u00a0\u200b-\u200f\u2028\u2029\ufeff]/g;

/**
 * Whether a URL may be put in an attribute the browser will fetch or follow.
 *
 * A relative URL is allowed and resolved against the page, which is how a
 * proxied media path arrives. Everything absolute has to name a scheme on the
 * list. `data:` is excluded even for images: `data:text/html` in an `href` is
 * a document, and telling the harmless case apart means parsing a mime type
 * out of untrusted text.
 */
export function isSafeUrl(value: string): boolean {
  const cleaned = value.replace(INVISIBLE, "");
  if (!cleaned) return false;
  // Scheme-relative. It looks local and goes wherever it likes — the same trap
  // `safeReturnPath` closes for the sign-in redirect, and the reason this is
  // checked *first*: `//evil.test/x` contains no colon, so a "no scheme means
  // relative" test waves it through.
  if (cleaned.startsWith("//")) return false;
  // A rooted or relative path has no scheme to be unsafe.
  if (cleaned.startsWith("/")) return true;
  if (!cleaned.includes(":")) return true;
  try {
    return SAFE_SCHEMES.has(new URL(cleaned).protocol);
  } catch {
    return false;
  }
}

/**
 * Whether one attribute survives on one tag.
 *
 * The `on*` check is not redundant with the allowlist — it is the assertion
 * that the allowlist can never be widened into an event handler by accident,
 * and it is the single most valuable line here.
 */
export function isAllowedAttribute(tag: string, name: string, value: string): boolean {
  const attribute = name.toLowerCase();
  // Belt and braces: no event handler, ever, on any tag.
  if (attribute.startsWith("on")) return false;
  // A hostile document must not be able to borrow the panel's own utilities.
  if (attribute === "class" || attribute === "id") return false;
  // `style` can position an invisible overlay over the whole panel, so it
  // survives only as one alignment (see `GLOBAL_ATTRIBUTES`).
  const global = GLOBAL_ATTRIBUTES[attribute];
  if (global) return global(value);

  const permitted = ALLOWED_ATTRIBUTES[tag.toLowerCase()];
  if (!permitted?.has(attribute)) return false;

  if (attribute === "href" || attribute === "src" || attribute === "srcset") {
    return isSafeUrl(value);
  }
  return VALUE_RULES[attribute]?.(value) ?? true;
}

export function isAllowedTag(tag: string): boolean {
  return ALLOWED_TAGS.has(tag.toLowerCase());
}

/**
 * Tags whose *contents* go with them.
 *
 * Unwrapping a `<script>` and keeping its children would put the script's
 * source on the page as text, which is at best confusing; unwrapping a
 * `<style>` puts CSS in the prose. Everything else that is merely not on the
 * allowlist keeps its children, because a stray `<section>` around a paragraph
 * should not delete the paragraph.
 */
export const DROPPED_WITH_CONTENT = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "template",
  "noscript",
  "svg",
  "math",
  "form",
  "input",
  "button",
  "select",
  "textarea",
  "link",
  "meta",
]);

/**
 * Sanitised HTML, ready to render.
 *
 * **Browser only** — it uses `DOMParser`, because the browser's own parser is
 * what will eventually interpret this string, and any expression that
 * disagrees with it is a gap an attacker can aim at. Called on the server it
 * returns the empty string rather than unsanitised markup: refusing to render
 * is a bug, rendering unsanitised is a breach.
 */
export function sanitizeHtml(html: string): string {
  if (typeof DOMParser === "undefined") return "";
  const parsed = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  walk(parsed.body);
  return parsed.body.innerHTML;
}

function walk(node: Element): void {
  // Backwards, because the loop removes and replaces as it goes.
  for (let index = node.children.length - 1; index >= 0; index -= 1) {
    const child = node.children[index];
    // Walking backwards keeps every index below `length` in range as the loop
    // removes things behind it, so this only narrows the type.
    if (!child) continue;
    const tag = child.tagName.toLowerCase();

    if (DROPPED_WITH_CONTENT.has(tag)) {
      child.remove();
      continue;
    }

    if (!isAllowedTag(tag)) {
      // Keep the words, drop the wrapper — **after cleaning what is inside it.**
      // The children move up to indices this backward loop has already passed,
      // so a child unwrapped first was never walked at all: until then,
      // `<section><img src=x onerror=…></section>` came out as a live handler
      // and `<section><script>` kept its script. Found by mutation testing, and
      // only reachable once a test could run the walk in a DOM.
      walk(child);
      const parent = child.parentNode;
      while (child.firstChild) parent?.insertBefore(child.firstChild, child);
      child.remove();
      continue;
    }

    for (const attribute of [...child.attributes]) {
      if (!isAllowedAttribute(tag, attribute.name, attribute.value)) {
        child.removeAttribute(attribute.name);
      }
    }

    // Written back as the one declaration it was allowed for, so the string
    // that reaches the page is ours rather than a hostile one that passed.
    const align = textAlignOf(child.getAttribute("style") ?? "");
    if (align) child.setAttribute("style", `text-align: ${align}`);

    // A link that leaves the panel must not hand the opener over with it.
    if (tag === "a" && child.getAttribute("target") === "_blank") {
      child.setAttribute("rel", "noopener noreferrer");
    }

    walk(child);
  }
}
