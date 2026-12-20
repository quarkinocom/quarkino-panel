import type * as React from "react";

/**
 * The seam between `SortableList` and the `@dnd-kit` chunk behind it.
 *
 * Here rather than in either, because both sides need it and only one of them
 * may name `@dnd-kit`: a type imported from `sortable-drag.tsx` would pull that
 * module into the eager graph and undo the lazy boundary it exists for. This
 * file imports nothing but React's types.
 */

/** What one row gets from the drag layer, or nothing at all before it lands. */
export interface ItemDrag {
  /** Named `setNode` rather than `ref`: a callback ref is not a ref object, and
   * `react-hooks` reads a property called `ref` during render as an access to
   * one. */
  setNode?: (node: HTMLElement | null) => void;
  style?: React.CSSProperties;
  /** Spread onto whatever starts the drag — the grip, or the row itself. */
  handleProps?: React.HTMLAttributes<HTMLElement>;
  dragging?: boolean;
}

/** Every word the drag layer says, already translated by `SortableList`. */
export interface SortableDragLabels {
  instructions: string;
  lifted: (name: string) => string;
  over: (name: string, target: string) => string;
  dropped: (name: string, target: string) => string;
  cancelled: string;
  nameOf: (id: string) => string | undefined;
  overlayFor: (id: string) => React.ReactNode;
}

export interface SortableDragProps {
  ids: readonly string[];
  layout: "list" | "grid";
  labels: SortableDragLabels;
  onDrop: (id: string, overId: string) => void;
  /**
   * One row, given whatever the drag layer has for it — nothing, before the
   * chunk lands.
   *
   * **A callback rather than a component read from a context**, which is the
   * shape this went through twice before landing here. `react-hooks`'
   * `static-components` rule refuses a component that arrives through a hook —
   * from `useState` and from `useContext` alike — because it cannot prove the
   * identity is stable, and a component whose identity changes resets its
   * state. A function is not a component, so the rows are built by one function
   * that both branches call and the hooks stay where they are declared.
   */
  renderRow: (id: string, drag: ItemDrag) => React.ReactNode;
  /**
   * The rows, wrapped in whatever holds them.
   *
   * The drag layer has to render the rows — `useSortable` only works under a
   * `DndContext` — but it must not own the `<ul>`, because `DragOverlay` draws
   * a `<div>` beside them and a `div` inside a `ul` is not a list.
   */
  renderList: (rows: React.ReactNode) => React.ReactNode;
}
