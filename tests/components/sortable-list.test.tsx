import assert from "node:assert/strict";
import test from "node:test";

import { fireEvent } from "@testing-library/react";
import * as React from "react";

import { SortableList } from "../../src/components/ui/sortable-list.tsx";
import { renderPanel } from "../support/render.tsx";

/**
 * The claims here are the ones the six source blocks got wrong: that a row's
 * controls say *which* row they are about, that a move is announced, that the
 * ends of the list do not offer a move that cannot happen, and that a read-only
 * list does not offer one at all.
 */

const NAMES = ["Alpha", "Bravo", "Charlie"];

function Controlled({ readOnly = false }: { readOnly?: boolean }) {
  const [order, setOrder] = React.useState(["0", "1", "2"]);
  return (
    <SortableList
      readOnly={readOnly}
      items={order.map((id) => ({
        id,
        name: NAMES[Number(id)],
        content: <span>{NAMES[Number(id)]}</span>,
      }))}
      onReorder={setOrder}
    />
  );
}

const names = (view: ReturnType<typeof renderPanel>) =>
  Array.from(view.container.querySelectorAll("li span:not([aria-hidden])")).map(
    (node) => node.textContent,
  );

const button = (view: ReturnType<typeof renderPanel>, label: string) =>
  view.container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);

test("a row's controls name the row, so three of them are not three of the same", () => {
  const view = renderPanel(<Controlled />);
  const labels = Array.from(view.container.querySelectorAll("button")).map((node) =>
    node.getAttribute("aria-label"),
  );
  // Every label is distinct, which is the whole point: "Drag to reorder" on
  // every row is what the sources shipped.
  assert.equal(new Set(labels).size, labels.length);
  assert.equal(labels.includes("Move Bravo earlier"), true);
  assert.equal(labels.includes("Move Bravo later"), true);
  view.unmount();
});

test("moving hands back the whole ordering, not a delta", () => {
  let got: string[] | null = null;
  const view = renderPanel(
    <SortableList
      items={["0", "1", "2"].map((id) => ({
        id,
        name: NAMES[Number(id)],
        content: <span>{NAMES[Number(id)]}</span>,
      }))}
      onReorder={(order) => (got = order)}
    />,
  );
  fireEvent.click(button(view, "Move Charlie earlier")!);
  assert.deepEqual(got, ["0", "2", "1"]);
  view.unmount();
});

test("the list actually rearranges, in the order a reader would read it", () => {
  const view = renderPanel(<Controlled />);
  assert.deepEqual(names(view), ["Alpha", "Bravo", "Charlie"]);
  fireEvent.click(button(view, "Move Alpha later")!);
  assert.deepEqual(names(view), ["Bravo", "Alpha", "Charlie"]);
  view.unmount();
});

test("the ends of the list do not offer a move that cannot happen", () => {
  const view = renderPanel(<Controlled />);
  assert.equal(button(view, "Move Alpha earlier")!.disabled, true);
  assert.equal(button(view, "Move Charlie later")!.disabled, true);
  assert.equal(button(view, "Move Bravo earlier")!.disabled, false);
  // Disabled rather than absent, deliberately: removing it would shift every
  // other control on the row each time an item reached an end.
  view.unmount();
});

test("the move is announced with the name and where it landed", () => {
  const view = renderPanel(<Controlled />);
  const live = view.container.querySelector('[aria-live="polite"]')!;
  assert.equal(live.textContent, "");
  fireEvent.click(button(view, "Move Alpha later")!);
  assert.equal(live.textContent, "Alpha moved to position 2 of 3");
  view.unmount();
});

test("focus survives a move, because React moves the node that holds it", () => {
  const view = renderPanel(<Controlled />);
  const pressed = button(view, "Move Alpha later")!;
  pressed.focus();
  fireEvent.click(pressed);
  // The same button, found again after the list rebuilt around it.
  assert.equal(
    (document.activeElement as HTMLElement).getAttribute("aria-label"),
    "Move Alpha later",
  );
  view.unmount();
});

test("a move that lands at an end rescues onto the row's other control", () => {
  const view = renderPanel(<Controlled />);
  const pressed = button(view, "Move Bravo earlier")!;
  pressed.focus();
  fireEvent.click(pressed);
  // Bravo is now first, so "earlier" is disabled — focus goes to "later"
  // rather than to the document body.
  assert.equal(
    (document.activeElement as HTMLElement).getAttribute("aria-label"),
    "Move Bravo later",
  );
  view.unmount();
});

test("a read-only list offers nothing rather than offering it greyed out", () => {
  const view = renderPanel(<Controlled readOnly />);
  assert.equal(view.container.querySelectorAll("button").length, 0);
  // …and the rows are still all there and still readable.
  assert.deepEqual(names(view), NAMES);
  view.unmount();
});

test("a one-item list draws its row and no move it could not make", () => {
  const view = renderPanel(
    <SortableList
      items={[{ id: "0", name: "Alpha", content: <span>Alpha</span> }]}
      onReorder={() => {}}
    />,
  );
  const buttons = Array.from(view.container.querySelectorAll("button"));
  assert.equal(buttons.length, 2);
  assert.equal(
    buttons.every((node) => node.disabled),
    true,
  );
  view.unmount();
});
