"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
  type ScreenReaderInstructions,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import * as React from "react";

import type { SortableDragProps } from "./sortable-parts";

/**
 * The pointer half of `SortableList`, and the only place `@dnd-kit` is named.
 *
 * **Reached through `React.lazy` and imported by nothing.** `@dnd-kit/core` is
 * 22.1 KB gzipped, `sortable` 4.7 and `utilities` 2.4 — about 30 KB — which is
 * the treatment ApexCharts and Tiptap got, for a reason that matters more here
 * than for either of those: the keyboard path must work on the first paint. A
 * list that is operable only once a chunk lands is unusable on a slow
 * connection for exactly the people least able to use a mouse.
 *
 * So the arrangement is: `SortableList` renders and works; this arrives and
 * adds drag. Nothing about the list changes when it does, because the drop is
 * routed through the same `moveOver` and announced by the same live region the
 * buttons use.
 */

/**
 * `@dnd-kit` ships its own announcements, in English, inside the bundle —
 * *"To pick up a draggable item, press the space bar."* Non-negotiable 2 says
 * every word a person reads comes from `messages/*.json`, and a string in
 * `node_modules` is one no scanner in this repository can see. So every one of
 * them is replaced and the library's defaults are unreachable.
 */
function announcementsFrom(labels: SortableDragProps["labels"]): Announcements {
  const name = (id: string) => labels.nameOf(id) ?? id;
  return {
    onDragStart: ({ active }) => labels.lifted(name(String(active.id))),
    onDragOver: ({ active, over }) =>
      over ? labels.over(name(String(active.id)), name(String(over.id))) : undefined,
    onDragEnd: ({ active, over }) =>
      over ? labels.dropped(name(String(active.id)), name(String(over.id))) : labels.cancelled,
    onDragCancel: () => labels.cancelled,
  };
}

export default function SortableDrag({
  ids,
  layout,
  labels,
  onDrop,
  renderRow,
  renderList,
}: SortableDragProps) {
  const [active, setActive] = React.useState<string | null>(null);

  const sensors = useSensors(
    // Six pixels before a drag begins, so a press on the grip that was meant as
    // a click — or a finger that moved slightly while tapping — is still a
    // click and not a two-pixel reorder.
    //
    // No `KeyboardSensor`. It activates on a focused draggable and there is
    // none: the grip takes `listeners` and not `attributes`, so it is not a
    // control. Space-to-lift would be a third keyboard grammar for reordering
    // in a panel that already has two, and the buttons on each row are the two
    // an operator has already met on `MediaField` and the dashboard.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const instructions: ScreenReaderInstructions = { draggable: labels.instructions };

  const start = (event: DragStartEvent) => setActive(String(event.active.id));
  const end = (event: DragEndEvent) => {
    setActive(null);
    if (event.over) onDrop(String(event.active.id), String(event.over.id));
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{
        announcements: announcementsFrom(labels),
        screenReaderInstructions: instructions,
      }}
      onDragStart={start}
      onDragEnd={end}
      onDragCancel={() => setActive(null)}
    >
      <SortableContext
        items={ids as string[]}
        strategy={layout === "grid" ? rectSortingStrategy : verticalListSortingStrategy}
      >
        {renderList(ids.map((id) => <LiveRow key={id} id={id} renderRow={renderRow} />))}
      </SortableContext>
      {/* The overlay is `position: fixed` — the same fact recorded about a
          popper — so it is not in the list's flow and lands over whatever is
          beside it. `z-overlay` is the scale's answer; a number here is what
          `check-z-index` exists to refuse. */}
      <DragOverlay className="z-overlay">
        {active ? <div className="opacity-90 shadow-lg">{labels.overlayFor(active)}</div> : null}
      </DragOverlay>
    </DndContext>
  );
}

/** One row, once the chunk has landed: the same callback, with real props. */
function LiveRow({ id, renderRow }: { id: string; renderRow: SortableDragProps["renderRow"] }) {
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return renderRow(id, {
    setNode: setNodeRef,
    // `transition` is a string the browser interpolates rather than a style
    // rewritten per frame, so `globals.css`'s reduced-motion block reaches it:
    // `transition-duration: 0.01ms !important` on `*` outranks a non-important
    // inline declaration. That is why this needed no opt-in, and it is the
    // difference from the animation engine the first port in this batch
    // declined.
    style: { transform: CSS.Transform.toString(transform), transition },
    // `listeners` and deliberately **not** `attributes`. `useSortable`'s
    // attributes make the handle a focusable `role="button"` announced as
    // "sortable" — a control whose keyboard behaviour is lift and cancel, and
    // whose *moving* this component does with the buttons on the row instead.
    // Spreading them gives every row a third tab stop that picks an item up and
    // cannot put it down, and lands `aria-hidden` on a focusable element, which
    // is a defect axe names.
    handleProps: listeners as React.HTMLAttributes<HTMLElement>,
    dragging: isDragging,
  });
}
