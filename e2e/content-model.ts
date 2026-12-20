/**
 * Every block element in a parent that permits it.
 *
 * A `<div>` inside a `<button>` is repaired differently by each parser, and a
 * heading inside one is not a heading at all — a button's content is
 * flattened into its name, so the heading never reaches a screen reader's
 * heading list. Neither is visible, neither fails a type check, and axe does
 * not report either.
 *
 * The rule is the HTML content model's, narrowed to what it can decide from
 * the tree alone: an element that is **flow content only** may not sit
 * anywhere under an element that takes **phrasing content only**. `<a>` is
 * deliberately absent from both lists — it is transparent, and takes whatever
 * its own parent takes. Inside an `<svg>` none of this applies.
 *
 * A page function: it is handed to `page.evaluate`, so it closes over nothing.
 */
export function findContentModelBreaks(): string[] {
  const PHRASING_ONLY = new Set([
    "SPAN",
    "BUTTON",
    "LABEL",
    "P",
    "H1",
    "H2",
    "H3",
    "H4",
    "H5",
    "H6",
    "EM",
    "STRONG",
    "SMALL",
    "B",
    "I",
    "CODE",
    "ABBR",
    "TIME",
    "SUB",
    "SUP",
    "Q",
    "CITE",
  ]);
  const FLOW_ONLY = new Set([
    "DIV",
    "P",
    "H1",
    "H2",
    "H3",
    "H4",
    "H5",
    "H6",
    "UL",
    "OL",
    "DL",
    "SECTION",
    "ARTICLE",
    "ASIDE",
    "HEADER",
    "FOOTER",
    "NAV",
    "MAIN",
    "FORM",
    "TABLE",
    "FIGURE",
    "BLOCKQUOTE",
    "PRE",
    "HR",
    "FIELDSET",
    "ADDRESS",
    "DETAILS",
  ]);

  const found = new Map<string, number>();
  for (const element of document.body.querySelectorAll("*")) {
    if (!FLOW_ONLY.has(element.tagName) || element.closest("svg")) continue;
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      if (!PHRASING_ONLY.has(parent.tagName)) continue;
      // Named by the innermost thing that says what it is, so a report points
      // at a component rather than at "some span".
      const owner = parent.closest("[data-slot], [data-catalog-state], [role], [class]");
      const where =
        owner?.getAttribute("data-slot") ??
        owner?.getAttribute("role") ??
        owner?.getAttribute("class")?.split(" ").slice(0, 3).join(" ") ??
        "";
      const key = `${parent.tagName.toLowerCase()} > ${element.tagName.toLowerCase()} (${where})`;
      found.set(key, (found.get(key) ?? 0) + 1);
      break;
    }
  }
  return [...found].map(([key, count]) => `${count} × ${key}`);
}
