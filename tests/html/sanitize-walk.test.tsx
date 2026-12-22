/**
 * The sanitiser's tree walk, in a DOM.
 *
 * `sanitize.test.ts` holds the policy — which tags, attributes and schemes —
 * and says honestly that the walk applying it "cannot be exercised outside a
 * browser". jsdom has `DOMParser`, so it can be exercised here, and the first
 * time it was, it failed: a child of an **unwrapped** tag moved up to an index
 * the backward loop had already passed and was never cleaned. Every payload
 * below arrives inside a wrapper for that reason.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { sanitizeHtml } from "../../src/lib/html/sanitize.ts";

const clean = (html: string) => sanitizeHtml(html);

test("what an unwrapped tag held is cleaned before it is kept", () => {
  // The two that were live: an event handler and a script, one wrapper deep.
  assert.equal(clean("<section><img src=x onerror=alert(1)></section>"), '<img src="x">');
  assert.equal(clean("<section><script>alert(1)</script></section>"), "");
  // And through any depth of wrappers, which is where the first fix would
  // have stopped if it had only re-walked one level.
  assert.equal(clean("<font><font><iframe src=//evil></iframe></font></font>"), "");
  assert.equal(
    clean(
      "<div><section><article><a href='javascript:alert(1)' onclick=x>go</a></article></section></div>",
    ),
    "<div><a>go</a></div>",
  );
});

test("an unwrapped tag keeps its words, in order", () => {
  assert.equal(clean("<p>1</p><section>2</section><p>3</p>"), "<p>1</p>2<p>3</p>");
  assert.equal(clean("<section><b>a</b> and <i>b</i></section>"), "<b>a</b> and <i>b</i>");
});

test("a dropped tag takes its contents with it; an allowed one keeps them", () => {
  assert.equal(clean("<p>keep<script>x</script></p>"), "<p>keep</p>");
  assert.equal(clean("<p>a<style>p{}</style>b</p>"), "<p>ab</p>");
  assert.equal(
    clean("<blockquote><p>quoted</p></blockquote>"),
    "<blockquote><p>quoted</p></blockquote>",
  );
});

test("attributes are held to the policy on every allowed tag, however deep", () => {
  assert.equal(
    clean('<p class="x" style="position:fixed" id="y" onmouseover="z">t</p>'),
    "<p>t</p>",
  );
  assert.equal(
    clean('<ul><li><a href="https://example.com" title="t" data-x="1">l</a></li></ul>'),
    '<ul><li><a href="https://example.com" title="t">l</a></li></ul>',
  );
});

test("an alignment and a direction are kept, and the style is written back as ours", () => {
  assert.equal(
    clean('<section><p dir="rtl" style="TEXT-ALIGN:Center;">سلام</p></section>'),
    '<p dir="rtl" style="text-align: center">سلام</p>',
  );
  // One declaration too many and the whole attribute goes, not just the rest.
  assert.equal(clean('<p style="text-align: end; position: fixed; inset: 0">t</p>'), "<p>t</p>");
  assert.equal(
    clean('<ol start="3" type="i" onclick="x"><li>t</li></ol>'),
    '<ol start="3" type="i"><li>t</li></ol>',
  );
  assert.equal(
    clean("<p>H<sub>2</sub>O, <del>old</del> <ins>new</ins></p>"),
    "<p>H<sub>2</sub>O, <del>old</del> <ins>new</ins></p>",
  );
});

test("a link that opens a new tab cannot reach back to the panel", () => {
  assert.equal(
    clean('<a href="https://example.com" target="_blank">x</a>'),
    '<a href="https://example.com" target="_blank" rel="noopener noreferrer">x</a>',
  );
  // And one that does not open a new tab is left as it was.
  assert.equal(clean('<a href="/path">x</a>'), '<a href="/path">x</a>');
});
