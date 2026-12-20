import assert from "node:assert/strict";
import test from "node:test";

/**
 * What `Toolbar` claims that reading it cannot settle — and all of it is the
 * half the source it was ported from had nothing of. That component was four
 * buttons, four tab stops, no arrow keys, and a strip of every label at once
 * sitting in the accessibility tree.
 *
 * Geometry is not here and cannot be: jsdom lays nothing out. Where the hint
 * lands was checked in a browser, and the arithmetic behind it has its own test.
 */
import * as React from "react";
import userEvent from "@testing-library/user-event";

import { renderPanel } from "../support/render.tsx";
import { Toolbar, type ToolbarEntry, type ToolbarItem } from "../../src/components/ui/toolbar.tsx";

const Glyph = () => <svg aria-hidden="true" viewBox="0 0 10 10" />;

function items(overrides: Partial<Record<string, Partial<ToolbarItem>>> = {}): ToolbarItem[] {
  return ["bold", "italic", "underline", "strike"].map((key) => ({
    key,
    label: key,
    icon: <Glyph />,
    onSelect: () => {},
    ...overrides[key],
  }));
}

function buttons(view: { container: HTMLElement }) {
  return [...view.container.querySelectorAll<HTMLButtonElement>(".toolbar-button")];
}

test("it is a named toolbar, and one tab stop rather than four", () => {
  const view = renderPanel(<Toolbar label="Formatting" items={items()} />);

  const row = view.getByRole("toolbar", { name: "Formatting" });
  assert.equal(row.getAttribute("aria-orientation"), "horizontal");

  const tabbable = buttons(view).filter((button) => button.tabIndex === 0);
  assert.equal(tabbable.length, 1, "a roving tabindex leaves exactly one way in");
  view.unmount();
});

test("the arrow keys move inside it, and wrap", async () => {
  const user = userEvent.setup({ document });
  const view = renderPanel(<Toolbar label="Formatting" items={items()} />);
  const [bold, italic, , strike] = buttons(view);

  await user.tab();
  assert.equal(document.activeElement, bold);

  await user.keyboard("{ArrowRight}");
  assert.equal(document.activeElement, italic);

  await user.keyboard("{ArrowLeft}{ArrowLeft}");
  assert.equal(document.activeElement, strike, "moving back past the first wraps to the last");

  await user.keyboard("{Home}");
  assert.equal(document.activeElement, bold);
  await user.keyboard("{End}");
  assert.equal(document.activeElement, strike);
  view.unmount();
});

test("in a right-to-left panel, ArrowLeft is forward", async () => {
  // The defect this exists for is silent: the toolbar works, and every operator
  // reading right-to-left finds the arrow keys running backwards. `TreeView`
  // already settled the rule — the keys move along the inline axis, not along
  // the screen.
  const user = userEvent.setup({ document });
  const view = renderPanel(<Toolbar label="قالب‌بندی" items={items()} />, { locale: "fa" });
  const [bold, italic] = buttons(view);

  await user.tab();
  assert.equal(document.activeElement, bold);

  await user.keyboard("{ArrowLeft}");
  assert.equal(
    document.activeElement,
    italic,
    "ArrowLeft moves to the next item, not the previous",
  );

  await user.keyboard("{ArrowRight}");
  assert.equal(document.activeElement, bold);
  view.unmount();
});

test("the arrows step over a disabled control", async () => {
  const user = userEvent.setup({ document });
  const view = renderPanel(
    <Toolbar label="Formatting" items={items({ italic: { disabled: true } })} />,
  );
  const [bold, , underline] = buttons(view);

  await user.tab();
  await user.keyboard("{ArrowRight}");
  assert.equal(document.activeElement, underline, "focus never lands on something unusable");

  await user.keyboard("{ArrowLeft}");
  assert.equal(document.activeElement, bold);
  view.unmount();
});

test("pressed is a state only where there is one", () => {
  // A one-shot action carrying aria-pressed announces a state it does not have,
  // which is `editor-toolbar`'s rule one layer down.
  const view = renderPanel(
    <Toolbar
      label="Formatting"
      items={items({ bold: { pressed: true }, italic: { pressed: false } })}
    />,
  );
  const [bold, italic, underline] = buttons(view);

  assert.equal(bold.getAttribute("aria-pressed"), "true");
  assert.equal(italic.getAttribute("aria-pressed"), "false");
  assert.equal(underline.getAttribute("aria-pressed"), null);
  view.unmount();
});

test("the shortcut is announced as well as drawn", () => {
  const view = renderPanel(
    <Toolbar
      label="Formatting"
      items={items({ bold: { shortcut: "Ctrl+B", keyshortcuts: "Control+B" } })}
    />,
  );
  const [bold] = buttons(view);
  assert.equal(bold.getAttribute("aria-keyshortcuts"), "Control+B");
  // And the legend is drawn in the hint rather than in the button, so the
  // button's name stays the control's name.
  assert.equal(bold.getAttribute("aria-label"), "bold");
  view.unmount();
});

test("the hint is not part of what a screen reader reads", () => {
  // It holds every label laid end to end so one can be revealed by sliding, and
  // a screen reader that reached it would announce the whole toolbar as a
  // sentence. Each button already carries its own name.
  const view = renderPanel(<Toolbar label="Formatting" items={items()} />);
  const hint = view.container.querySelector(".toolbar-hint");

  assert.ok(hint, "the hint stays in the document so its labels can be measured");
  assert.equal(hint?.getAttribute("aria-hidden"), "true");
  assert.equal(hint?.getAttribute("data-shown"), "false");
  view.unmount();
});

test("focus shows the hint, and it names the focused control", async () => {
  const user = userEvent.setup({ document });
  const view = renderPanel(<Toolbar label="Formatting" items={items()} />);

  await user.tab();
  const hint = view.container.querySelector(".toolbar-hint");
  assert.equal(hint?.getAttribute("data-shown"), "true");
  // Arriving, not travelling: the first hint of a visit appears where it
  // belongs rather than sliding in from the row's edge.
  assert.equal(hint?.getAttribute("data-moving"), "false");

  await user.keyboard("{ArrowRight}");
  assert.equal(hint?.getAttribute("data-moving"), "true", "the second one slides");
  view.unmount();
});

test("hint={false} leaves the controls named and unlabelled", () => {
  const view = renderPanel(<Toolbar label="Formatting" items={items()} hint={false} />);
  assert.equal(view.container.querySelector(".toolbar-hint"), null);
  assert.equal(buttons(view)[0]?.getAttribute("aria-label"), "bold");
  view.unmount();
});

test("choosing a control runs its own action, not the toolbar's", async () => {
  const user = userEvent.setup({ document });
  const chosen: string[] = [];
  const view = renderPanel(
    <Toolbar
      label="Formatting"
      items={items({
        bold: { onSelect: () => chosen.push("bold") },
        italic: { onSelect: () => chosen.push("italic") },
      })}
    />,
  );

  await user.click(buttons(view)[1]!);
  assert.deepEqual(chosen, ["italic"]);
  view.unmount();
});

test("a separator is a rule, not a stop", async () => {
  // The reason the whole row is one toolbar rather than several side by side:
  // `role="toolbar"` promises one tab stop with the arrows moving inside it, so
  // splitting at every group would have cost one tab per group and given each
  // group its own hint. The ARIA pattern puts separators inside the toolbar.
  const user = userEvent.setup({ document });
  const [bold, italic, underline, strike] = items();
  const entries: ToolbarEntry[] = [
    bold!,
    italic!,
    { kind: "separator", key: "rule" },
    underline!,
    strike!,
  ];
  const view = renderPanel(<Toolbar label="Formatting" items={entries} />);

  const rule = view.container.querySelector('[role="separator"]');
  assert.ok(rule);
  assert.equal(rule?.getAttribute("aria-orientation"), "vertical");

  await user.tab();
  await user.keyboard("{ArrowRight}{ArrowRight}");
  assert.equal(
    document.activeElement,
    buttons(view)[2],
    "two steps from the first control is the third control, rule or no rule",
  );
  view.unmount();
});

test("a spacer takes no part in anything a person can reach", () => {
  const [bold, italic] = items();
  const entries: ToolbarEntry[] = [bold!, { kind: "spacer", key: "gap" }, italic!];
  const view = renderPanel(<Toolbar label="Formatting" items={entries} />);

  assert.equal(buttons(view).length, 2);
  // It draws nothing at all. A flexible element would have been the obvious
  // way and is wrong the moment the row wraps: it eats the rest of its line and
  // pushes what follows onto the next one at the *beginning*. The push is a
  // margin on the control after it instead.
  assert.equal(view.container.querySelector(".toolbar-spacer"), null);
  assert.equal(buttons(view)[0]?.dataset.pushed, undefined);
  assert.equal(buttons(view)[1]?.dataset.pushed, "true");
  view.unmount();
});

test("a control that opens a menu is still the toolbar's own control", async () => {
  // `render` wraps rather than replaces, so the button keeps its roving
  // tabindex, its name and its membership of the arrow-key order. A trigger
  // that brought its own button would have left a hole in all three.
  const user = userEvent.setup({ document });
  const [bold, italic] = items();
  const entries: ToolbarEntry[] = [
    bold!,
    {
      key: "style",
      label: "Paragraph style",
      text: "Heading 2",
      render: (control) => <div data-wrapper>{control}</div>,
    },
    italic!,
  ];
  const view = renderPanel(<Toolbar label="Formatting" items={entries} />);

  // The words it shows, then what it is.
  const trigger = view.getByRole("button", { name: "Heading 2 Paragraph style" });
  assert.ok(trigger.closest("[data-wrapper]"), "the caller's wrapper is around it");
  assert.equal(
    trigger.querySelector("span:not([hidden])")?.textContent,
    "Heading 2",
    "the words in it report the current value",
  );
  assert.equal(trigger.getAttribute("aria-pressed"), null, "a menu trigger is not a toggle");

  await user.tab();
  await user.keyboard("{ArrowRight}");
  assert.equal(document.activeElement, trigger, "and the arrows still reach it");
  view.unmount();
});

test("a disabled first control does not leave the row unreachable", async () => {
  // Tab lands on the control that last had focus, which starts as the first.
  // If that one is disabled it can take neither focus nor a tabindex, and the
  // whole toolbar drops out of the tab order without anything erroring.
  const user = userEvent.setup({ document });
  const view = renderPanel(
    <Toolbar label="Formatting" items={items({ bold: { disabled: true } })} />,
  );

  await user.tab();
  assert.equal(document.activeElement, buttons(view)[1], "the first control that can take it");
  view.unmount();
});
