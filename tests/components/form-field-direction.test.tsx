import assert from "node:assert/strict";
import test from "node:test";

/**
 * A field's label is data, and takes its direction from its own text.
 *
 * Everything a person reads in this base comes from `messages/*.json` — except
 * the parts a backend names. `SchemaForm` renders from field metadata, so the
 * label, the group heading, the help text and a server's own validation message
 * are all in whatever language that backend chose, which is not necessarily the
 * language of the page around them. Left to inherit, an English label inside a
 * Persian form puts its trailing punctuation at the head of the line.
 *
 * What is asserted here is the **resolved** direction rather than the presence
 * of an attribute, because the attribute was never the point: `dir="auto"` is
 * only worth anything if the text underneath it actually decides. jsdom
 * implements `:dir()` and the first-strong algorithm behind it, so this is
 * answerable without a browser — which was measured before the test was written
 * rather than assumed.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { FieldSet } from "../../src/components/ui/field-set.tsx";
import { FormField } from "../../src/components/ui/form-field.tsx";
import { Input } from "../../src/components/ui/input.tsx";

/** Latin-first and Arabic-script-first strings, as a backend would send them. */
const EN = "Upstream latency";
const FA = "تأخیر سرویس بالادستی";
const EN_SENTENCE = "The slowest dependency, sampled.";
const FA_SENTENCE = "کندترین وابستگی، نمونه‌برداری‌شده.";

/** The resolved direction of an element, which is what a reader actually gets. */
function resolved(el: Element): "ltr" | "rtl" {
  return el.matches(":dir(rtl)") ? "rtl" : "ltr";
}

/**
 * The element carrying a piece of field text, which is deliberately **not** the
 * `<label>`, the `<legend>` or the `<p>` — see the comment in `form-field.tsx`.
 * Found by text rather than by class so the test keeps holding if the markup
 * around it moves.
 */
function labelText(container: HTMLElement, text: string): Element {
  const found = [...container.querySelectorAll("span")].find(
    (el) => el.textContent === text && el.hasAttribute("dir"),
  );
  assert.ok(found, `no direction-bearing element holds ${JSON.stringify(text)}`);
  return found;
}

for (const [locale, page, sameScript, otherScript, sameSentence, otherSentence] of [
  ["fa", "rtl", FA, EN, FA_SENTENCE, EN_SENTENCE],
  ["en", "ltr", EN, FA, EN_SENTENCE, FA_SENTENCE],
] as const) {
  const other = page === "rtl" ? "ltr" : "rtl";

  test(`a ${locale} form reads a ${other} label in its own direction`, () => {
    const view = renderPanel(
      <FormField label={otherScript} description={otherSentence}>
        <Input />
      </FormField>,
      { locale },
    );

    assert.equal(resolved(labelText(view.container, otherScript)), other);
    assert.equal(resolved(view.getByText(otherSentence)), other);
    view.unmount();
  });

  test(`a ${locale} form still reads its own labels the page's way`, () => {
    // The mirror case, and the one that would catch a fix that simply pinned
    // the opposite direction instead of deriving it.
    const view = renderPanel(
      <FormField label={sameScript} description={sameSentence}>
        <Input />
      </FormField>,
      { locale },
    );

    assert.equal(resolved(labelText(view.container, sameScript)), page);
    assert.equal(resolved(view.getByText(sameSentence)), page);
    view.unmount();
  });

  test(`a ${locale} form leaves the panel's own marks in the page's direction`, () => {
    // The reason the text is wrapped rather than the `<label>` given the
    // attribute: the `*`, the earlier lock and the `sr-only` notes are this repo's
    // words, in the page's language, and `dir="auto"` on the element would
    // resolve all of them from the label's first strong character.
    const view = renderPanel(
      <FormField label={otherScript} required readOnly>
        <Input />
      </FormField>,
      { locale },
    );

    const label = view.container.querySelector("label");
    assert.ok(label);
    assert.equal(label.getAttribute("dir"), null);
    assert.equal(resolved(label), page);
    view.unmount();
  });

  test(`a ${locale} form reads a ${other} server error in its own direction`, () => {
    // A client rule returns a key the renderer resolves, so that message is in
    // the page's language — but `AppError.fields` maps a server's own message
    // back onto the input that failed, and that one is not. One string, two
    // origins, indistinguishable here.
    const view = renderPanel(
      <FormField label={sameScript} error={otherSentence}>
        <Input />
      </FormField>,
      { locale },
    );

    assert.equal(resolved(view.getByText(otherSentence)), other);
    view.unmount();
  });

  test(`a ${locale} group heading takes its own direction`, () => {
    // `FieldSet` is the second place field metadata is drawn, and it drifted
    // once already: the earlier lesson is that two renderers of one thing diverge in
    // the half nobody is looking at.
    const view = renderPanel(
      <FieldSet legend={otherScript} description={otherSentence}>
        <FormField label={sameScript}>
          <Input />
        </FormField>
      </FieldSet>,
      { locale },
    );

    // The text, not the `<legend>` — and the `<legend>` asserted to carry no
    // direction of its own, because that is the half that keeps the heading
    // aligned with the fields under it instead of jumping to the far edge.
    const legend = view.container.querySelector("legend");
    assert.ok(legend);
    assert.equal(legend.getAttribute("dir"), null);
    assert.equal(resolved(legend), page);
    assert.equal(resolved(labelText(view.container, otherScript)), other);
    assert.equal(resolved(view.getByText(otherSentence)), other);
    view.unmount();
  });
}

for (const locale of ["fa", "en"] as const) {
  test(`a ${locale} form reads a Persian line that opens on a Latin word right to left`, () => {
    // «JSONL …» opens on a Latin letter, so `dir="auto"` laid the whole Persian
    // sentence out left to right and it read backwards. Any Persian in the text
    // makes it Persian; the Latin run is isolated inside it.
    const help = "JSONL برای خروجی شبانه نیست.";
    const view = renderPanel(
      <FieldSet legend="API کلید">
        <FormField label="SKU کالا" description={help}>
          <Input />
        </FormField>
      </FieldSet>,
      { locale },
    );
    for (const text of [help, "API کلید", "SKU کالا"]) {
      const span = [...view.container.querySelectorAll("span[dir]")].find(
        (el) => el.textContent?.replace(/[⁦⁩]/g, "") === text,
      );
      assert.ok(span, `no direction-bearing element holds ${JSON.stringify(text)}`);
      assert.equal(resolved(span), "rtl");
      assert.ok(span.textContent!.includes("⁦"), "the Latin run is isolated");
    }
    view.unmount();
  });
}
