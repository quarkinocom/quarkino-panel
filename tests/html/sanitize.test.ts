/**
 * The sanitiser's policy, against payloads that are meant to get past it.
 *
 * `security-review` calls RICHTEXT the single most likely stored-XSS vector in
 * Quarkino. What is tested here is the **policy** — which tags, which
 * attributes, which URLs — because that is where every real bypass lives, and
 * because Node has no `DOMParser` so the tree walk that applies it cannot be
 * exercised outside a browser. That half is verified there; this half is
 * verified here, and the split is stated rather than papered over.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  ALLOWED_TAGS,
  DROPPED_WITH_CONTENT,
  isAllowedAttribute,
  isAllowedTag,
  isSafeUrl,
  sanitizeHtml,
  textAlignOf,
} from "../../src/lib/html/sanitize.ts";

test("no event handler survives, on any tag, ever", () => {
  // Not redundant with the attribute allowlist — this is the assertion that
  // the allowlist cannot be widened into an event handler by accident.
  for (const tag of ALLOWED_TAGS) {
    for (const handler of ["onclick", "onerror", "onload", "ONMOUSEOVER", "onFocus"]) {
      assert.equal(
        isAllowedAttribute(tag, handler, "alert(1)"),
        false,
        `${handler} was allowed on <${tag}>`,
      );
    }
  }
});

test("style, class and id are dropped everywhere", () => {
  for (const tag of ["a", "img", "div", "span", "p"]) {
    // `style` positions an invisible overlay; `class` borrows the panel's own
    // utilities to do the same thing without needing style at all.
    assert.equal(isAllowedAttribute(tag, "style", "position:fixed;inset:0"), false);
    assert.equal(isAllowedAttribute(tag, "class", "fixed inset-0 z-modal"), false);
    assert.equal(isAllowedAttribute(tag, "id", "anything"), false);
  }
});

test("style survives only as one alignment, and dir and lang only as what they mean", () => {
  // What an editor writes, and what the backend's rich-text list keeps.
  for (const align of ["left", "right", "center", "justify", "start", "end"]) {
    assert.equal(isAllowedAttribute("p", "style", `text-align: ${align}`), true, align);
    assert.equal(textAlignOf(`text-align:${align.toUpperCase()};`), align);
  }
  for (const hostile of [
    "text-align: center; position: fixed",
    "position: fixed; text-align: center",
    "text-align: expression(alert(1))",
    "text-align: center /* */",
    "text-align: inherit",
    "background: url(https://evil.test)",
    "",
  ]) {
    assert.equal(isAllowedAttribute("p", "style", hostile), false, hostile);
    assert.equal(textAlignOf(hostile), null, hostile);
  }
  assert.equal(isAllowedAttribute("p", "dir", "rtl"), true);
  assert.equal(isAllowedAttribute("td", "dir", "auto"), true);
  assert.equal(isAllowedAttribute("p", "dir", "sideways"), false);
  assert.equal(isAllowedAttribute("span", "lang", "fa-IR"), true);
  assert.equal(isAllowedAttribute("span", "lang", 'fa" onclick="x'), false);
});

test("the other per-tag values are held to what they can mean", () => {
  assert.equal(isAllowedAttribute("ol", "start", "3"), true);
  assert.equal(isAllowedAttribute("ol", "start", "x"), false);
  assert.equal(isAllowedAttribute("ol", "type", "i"), true);
  assert.equal(isAllowedAttribute("ol", "type", "disc; color:red"), false);
  assert.equal(isAllowedAttribute("ol", "reversed", ""), true);
  assert.equal(isAllowedAttribute("img", "loading", "lazy"), true);
  assert.equal(isAllowedAttribute("img", "loading", "soon"), false);
  // Named for one tag, nowhere else.
  assert.equal(isAllowedAttribute("p", "start", "3"), false);
  for (const tag of [
    "del",
    "ins",
    "sup",
    "sub",
    "mark",
    "bdi",
    "figure",
    "figcaption",
    "caption",
  ]) {
    assert.equal(isAllowedTag(tag), true, tag);
  }
});

test("an href only survives with a scheme on the list", () => {
  assert.equal(isAllowedAttribute("a", "href", "https://example.test"), true);
  assert.equal(isAllowedAttribute("a", "href", "/records/1"), true);
  assert.equal(isAllowedAttribute("a", "href", "mailto:a@example.test"), true);

  for (const hostile of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "  javascript:alert(1)",
    "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
  ]) {
    assert.equal(isAllowedAttribute("a", "href", hostile), false, `${hostile} was allowed`);
  }
});

test("an image src is held to the same rule as a link", () => {
  assert.equal(isAllowedAttribute("img", "src", "/media/abc/card"), true);
  assert.equal(isAllowedAttribute("img", "src", "https://cdn.example.test/a.png"), true);
  // `data:` is excluded even for images: `data:text/html` is a document, and
  // telling the harmless case apart means parsing a mime type out of
  // untrusted text.
  assert.equal(isAllowedAttribute("img", "src", "data:image/png;base64,iVBOR"), false);
  assert.equal(isAllowedAttribute("img", "src", "javascript:alert(1)"), false);
  // `srcdoc` is not on the list at all, and it is a whole document.
  assert.equal(isAllowedAttribute("img", "srcdoc", "<script>alert(1)</script>"), false);
});

test("the tags that carry code are dropped with their contents", () => {
  for (const tag of ["script", "style", "iframe", "object", "embed", "svg", "form"]) {
    assert.equal(isAllowedTag(tag), false, `<${tag}> is on the allowlist`);
    assert.equal(DROPPED_WITH_CONTENT.has(tag), true, `<${tag}> would keep its contents`);
  }
  // SVG especially: it is a script container, and it is one of the four kinds
  // an upload policy is allowed to permit.
  assert.equal(ALLOWED_TAGS.has("svg"), false);
});

test("an attribute the allowlist does not name is dropped even on an allowed tag", () => {
  assert.equal(isAllowedAttribute("a", "ping", "https://tracker.test"), false);
  assert.equal(isAllowedAttribute("a", "download", "x"), false);
  assert.equal(isAllowedAttribute("img", "onerror", "alert(1)"), false);
  assert.equal(isAllowedAttribute("p", "href", "https://example.test"), false);
});

test("a scheme-relative URL is not a rooted path", () => {
  // `//evil.test/x` looks local and goes wherever it likes — the same trap
  // `safeReturnPath` closes for the sign-in redirect.
  assert.equal(isSafeUrl("//evil.test/x"), false);
  assert.equal(isSafeUrl("/local/path"), true);
  assert.equal(isSafeUrl(""), false);
});

test("on a server, sanitising returns nothing rather than the input", () => {
  // Node has no DOMParser. Refusing to render is a bug; rendering unsanitised
  // is a breach, and the two must not be confused when this runs during SSR.
  assert.equal(sanitizeHtml("<p>hello</p>"), "");
});

test("an absolute URL the browser's own parser refuses is refused here too", () => {
  // It has a colon, so it is not a relative path — and `new URL` throws on it.
  // The catch that answers false was the one branch no test reached, and a
  // mutant answering true survived: an unparseable URL would have been kept.
  assert.equal(isSafeUrl("http://[::1"), false);
  assert.equal(isSafeUrl("https://exa mple.com:99999/"), false);
});
