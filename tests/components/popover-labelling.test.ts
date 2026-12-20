/**
 * `.test.ts`, not `.test.tsx`, and deliberately: this is the half of
 * `popover.tsx` that decides something rather than draws something, and it
 * decides it without a DOM. The extension is what picks the environment here.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { popoverLabelling } from "@/components/ui/popover-labelling";

const ids = { titleId: "panel-title", descriptionId: "panel-description" };

describe("popoverLabelling", () => {
  it("names the panel from a header title", () => {
    const result = popoverLabelling({ ...ids, hasTitle: true, hasDescription: false });

    assert.equal(result["aria-labelledby"], "panel-title");
    assert.equal(result["aria-label"], undefined);
    assert.equal(result["aria-describedby"], undefined);
  });

  it("describes the panel from a header description", () => {
    const result = popoverLabelling({ ...ids, hasTitle: true, hasDescription: true });

    assert.equal(result["aria-labelledby"], "panel-title");
    assert.equal(result["aria-describedby"], "panel-description");
  });

  /**
   * The one that matters most. A dangling `aria-labelledby` is worse than no
   * name at all: the panel looks named to anything auditing the markup and
   * announces as nothing to the person using it.
   */
  it("emits no id for an element that was not rendered", () => {
    const result = popoverLabelling({ ...ids, hasTitle: false, hasDescription: false });

    assert.equal(result["aria-labelledby"], undefined);
    assert.equal(result["aria-describedby"], undefined);
  });

  it("falls back to the caller's aria-label when no header named the panel", () => {
    const result = popoverLabelling({
      ...ids,
      hasTitle: false,
      hasDescription: false,
      ariaLabel: "Filters",
    });

    assert.equal(result["aria-label"], "Filters");
    assert.equal(result["aria-labelledby"], undefined);
  });

  /**
   * Accessible-name computation gives `aria-labelledby` precedence, so a panel
   * carrying both announces the title and never the label. Returning both
   * would leave a string that is written, translated and maintained and never
   * read — so it is dropped, and the conflict is visible.
   */
  it("drops an aria-label that a labelledby would have outranked anyway", () => {
    const fromHeader = popoverLabelling({
      ...ids,
      hasTitle: true,
      hasDescription: false,
      ariaLabel: "Filters",
    });
    assert.equal(fromHeader["aria-label"], undefined);
    assert.equal(fromHeader["aria-labelledby"], "panel-title");

    const fromCaller = popoverLabelling({
      ...ids,
      hasTitle: false,
      hasDescription: false,
      ariaLabel: "Filters",
      ariaLabelledBy: "row-7-name",
    });
    assert.equal(fromCaller["aria-label"], undefined);
    assert.equal(fromCaller["aria-labelledby"], "row-7-name");
  });

  /**
   * The caller may be pointing at a heading outside the panel — the row it was
   * opened from — and that is something they know and the component does not.
   */
  it("lets the caller's labelledby outrank the header's", () => {
    const result = popoverLabelling({
      ...ids,
      hasTitle: true,
      hasDescription: true,
      ariaLabelledBy: "row-7-name",
      ariaDescribedBy: "row-7-summary",
    });

    assert.equal(result["aria-labelledby"], "row-7-name");
    assert.equal(result["aria-describedby"], "row-7-summary");
  });

  /**
   * Rule 4. A panel a form field opens is named after the field first,
   * because a form with two date fields has two panels that would otherwise
   * announce identically.
   */
  it("puts the field's label ahead of the panel's own name", () => {
    const fromLabel = popoverLabelling({
      ...ids,
      hasTitle: false,
      hasDescription: false,
      labelId: "panel-label",
      fieldLabelId: "field-label",
    });
    assert.equal(fromLabel["aria-labelledby"], "field-label panel-label");

    const fromTitle = popoverLabelling({
      ...ids,
      hasTitle: true,
      hasDescription: false,
      fieldLabelId: "field-label",
    });
    // A title outranks the `label` prop, as it outranks everything but a
    // caller's own list.
    assert.equal(fromTitle["aria-labelledby"], "field-label panel-title");
  });

  it("does not prepend the field to a caller's own aria-labelledby", () => {
    const result = popoverLabelling({
      ...ids,
      hasTitle: true,
      hasDescription: false,
      fieldLabelId: "field-label",
      ariaLabelledBy: "row-heading",
    });
    assert.equal(result["aria-labelledby"], "row-heading");
  });

  it("keeps a caller's aria-label rather than swapping it for the field alone", () => {
    // An `aria-label` cannot join a list of ids, and dropping it for the
    // field's label would lose the one string that says what the panel is.
    const result = popoverLabelling({
      ...ids,
      hasTitle: false,
      hasDescription: false,
      fieldLabelId: "field-label",
      ariaLabel: "More actions",
    });
    assert.equal(result["aria-labelledby"], undefined);
    assert.equal(result["aria-label"], "More actions");
  });

  it("is named after the field alone when nothing else names it", () => {
    const result = popoverLabelling({
      ...ids,
      hasTitle: false,
      hasDescription: false,
      fieldLabelId: "field-label",
    });
    assert.equal(result["aria-labelledby"], "field-label");
  });
});
