import assert from "node:assert/strict";
import test from "node:test";

/**
 * The two halves of `FactList` that can be wrong, and neither is visible in a
 * screenshot: the pairing is in the markup rather than the spacing, and a
 * value with no strong letter in it keeps its own direction.
 *
 * The direction half is asserted on the **attribute**, deliberately. jsdom
 * lays nothing out and resolves no bidi, so asserting the rendered order here
 * would be asserting a thing this environment does not do — the browser's
 * first-strong pass is what settles it, and the component's whole contribution
 * is putting `dir` where that pass can see it. What is proved here is that the
 * attribute is on the value and only on the value, and that a caller can
 * override it; the resolution itself is measured in a browser and recorded in
 * the component.
 */
import * as React from "react";

import { renderPanel } from "../support/render.tsx";
import { FactList } from "../../src/components/ui/fact-list.tsx";

const phone = {
  id: "phone",
  label: "Phone",
  value: "+98 21 0000 0000",
  missingReason: "No phone recorded",
};

test("the pairing is in the markup, not in the spacing", () => {
  const { container } = renderPanel(<FactList items={[phone]} />);

  const list = container.querySelector("dl");
  assert.ok(list, "a fact list is a description list");
  assert.equal(list.querySelectorAll("dt").length, 1);
  assert.equal(list.querySelectorAll("dd").length, 1);
  assert.equal(list.querySelector("dt")?.textContent, "Phone");
  assert.equal(list.querySelector("dd")?.textContent, "+98 21 0000 0000");
});

test("the value carries a direction and the label does not", () => {
  // The label is UI copy in the panel's own language and takes the page's
  // direction like every other word on it. The value is the record's, and the
  // record does not speak the panel's language.
  const { container } = renderPanel(<FactList items={[phone]} />);

  assert.equal(container.querySelector("dd > span")?.getAttribute("dir"), "auto");
  assert.equal(container.querySelector("dt")?.getAttribute("dir"), null);
});

test("the cell keeps the page's direction, and holds its value on the line's start", () => {
  // A direction on the cell itself aligned «۰ / ۰» and a Latin sentence to the
  // far side of a Persian card. The value's own direction is on an inline box
  // inside it instead, which the cell places at its start.
  const { container } = renderPanel(<FactList items={[{ ...phone, value: "۰ / ۰" }]} />);
  const cell = container.querySelector("dd");
  assert.equal(cell?.getAttribute("dir"), null);
  assert.ok(cell?.className.includes("text-start"));
  const value = cell?.querySelector("span[dir]");
  assert.equal(value?.getAttribute("dir"), "auto");
  assert.ok(value?.className.includes("inline-block"));
  assert.equal(value?.textContent, "۰ / ۰");
});

test("a caller can override the direction of one value", () => {
  // First-strong is a heuristic, and the case it cannot get right is a phrase
  // that opens with a Latin word and continues in Persian.
  const { container } = renderPanel(
    <FactList items={[{ ...phone, value: "iPhone ۱۵ پرو مکس", dir: "rtl" }]} />,
  );

  assert.equal(container.querySelector("dd > span")?.getAttribute("dir"), "rtl");
});

test("three ways of having no value are all not-recorded, not a blank line", () => {
  // Empty string is in there because a value nobody filled in arrives as ""
  // from a form far more often than as null, and rendering it draws a label
  // with nothing under it.
  for (const value of [undefined, null, ""]) {
    const { container } = renderPanel(
      <FactList items={[{ ...phone, value: value as React.ReactNode }]} />,
    );

    const cell = container.querySelector("dd");
    assert.equal(cell?.querySelector("[aria-hidden]")?.textContent, "—");
    assert.equal(cell?.querySelector(".sr-only")?.textContent, "No phone recorded");
  }
});

test("a value of zero is a fact, not an absence", () => {
  // `0` is falsy and is the reason the check is written against three named
  // values rather than as `!fact.value`. A working system that reports nothing
  // where it should report none looks broken.
  const { container } = renderPanel(
    <FactList items={[{ ...phone, label: "Failures", value: 0 }]} />,
  );

  assert.equal(container.querySelector("dd")?.textContent, "0");
  assert.equal(container.querySelector("dd .sr-only"), null);
});

test("every fact gets its own pair, and the list keeps their order", () => {
  const { container } = renderPanel(
    <FactList
      items={[
        phone,
        { id: "city", label: "City", value: "Phoenix.", missingReason: "None" },
        { id: "email", label: "Email", value: "ada@example.com", missingReason: "None" },
      ]}
    />,
  );

  assert.deepEqual(
    [...container.querySelectorAll("dt")].map((node) => node.textContent),
    ["Phone", "City", "Email"],
  );
});

test("the aligned layout is the key-value card: one grid, labels beside values", () => {
  const { container } = renderPanel(<FactList layout="aligned" items={[phone]} />);
  const list = container.querySelector("dl");
  assert.ok(list?.classList.contains("kv-grid"));
  assert.ok(!list?.classList.contains("lg:grid-cols-2"), "columns does not apply");
  // The pairing is still terms and definitions, and the label may wrap.
  assert.equal(list?.querySelectorAll("dt").length, 1);
  assert.ok(container.querySelector("dt")?.classList.contains("break-words"));
});

test("a value is never cut with an ellipsis in either layout", () => {
  for (const layout of ["stacked", "aligned"] as const) {
    const { container, unmount } = renderPanel(<FactList layout={layout} items={[phone]} />);
    assert.doesNotMatch(container.innerHTML, /truncate|text-ellipsis/);
    unmount();
  }
});

test("a long value wraps inside its own column and cannot widen it over its neighbour", () => {
  // jsdom lays nothing out, so what is asserted is what the browser needs: the
  // grid cell may be narrower than its content, and the value may break
  // anywhere, which is what lets an email count as narrow when the box is sized.
  const { container } = renderPanel(
    <FactList
      items={[
        { ...phone, id: "name", label: "Name", value: "Ada" },
        {
          ...phone,
          id: "email",
          label: "Email",
          value: "a.very.long.customer.address@example.com",
        },
      ]}
    />,
  );
  const cell = container.querySelectorAll("dl > div")[1]!;
  assert.ok(cell.className.includes("min-w-0"), "the grid cell keeps its content's width");
  const value = cell.querySelector("dd")!;
  assert.ok(value.className.includes("min-w-0"));
  assert.ok(value.className.includes("wrap-anywhere"));
  assert.ok(value.querySelector("span[dir]")!.className.includes("wrap-anywhere"));
});

test("an empty fact draws one thing: the caller's word if it has one, otherwise the dash", () => {
  const worded = renderPanel(
    <FactList items={[{ ...phone, value: null, missingShown: "Not shipped yet" }]} />,
  );
  const said = worded.container.querySelector("dd")!;
  assert.equal(said.textContent, "Not shipped yet");
  assert.equal(said.querySelector('[aria-hidden="true"]'), null, "no dash beside the word");
  worded.unmount();

  const { container } = renderPanel(<FactList items={[{ ...phone, value: null }]} />);
  const dash = container.querySelector("dd")!;
  assert.equal(dash.querySelector('[aria-hidden="true"]')?.textContent, "—");
  // The reason is for a screen reader, not drawn beside the dash.
  assert.ok(dash.querySelector(".sr-only"));
});
