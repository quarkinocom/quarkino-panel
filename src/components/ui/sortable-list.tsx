"use client";

import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { cn } from "@/lib/cn";
import { moveBy, moveOver, type MoveOutcome } from "@/lib/sortable/order";

import type { ItemDrag } from "./sortable-parts";

/**
 * The pointer half, and it is not in this module's import graph.
 *
 * `@dnd-kit` is about 30 KB gzipped across three packages, so it goes in a
 * chunk no route's initial payload asks for — the treatment ApexCharts and
 * Tiptap already have here.
 *
 * **The shape of the boundary is the part that took three attempts**, and the
 * reason is one sentence: this component is handed the list as `children`, so a
 * boundary that renders nothing while it loads is a boundary that hides the
 * list. The whole argument for lazy-loading here is that the keyboard path must
 * not wait on a download; a boundary that hides the keyboard path *until* the
 * download finishes has it exactly backwards.
 *
 * - `next/dynamic` renders nothing until the chunk lands, and its `loading`
 *   component takes no props, so it cannot be the list. Refused.
 * - Loading it imperatively into state works, and `react-hooks`'
 *   `static-components` rule refuses it on sight — a component that arrives
 *   through a hook is one the compiler cannot prove is stable, whatever this
 *   particular one does.
 * - `React.lazy` **at module scope**, whose `Suspense` fallback is the list
 *   itself. The identity is static, the list is on screen throughout, and the
 *   two branches render the same `rows` element.
 *
 * The cost is one remount of the list when the chunk arrives: the element above
 * the `<ul>` changes, so React rebuilds the subtree. It happens within a tick of
 * hydration, before anybody can have pressed anything, and nothing that is kept
 * lives below it — the announcement is above, the order belongs to the caller.
 */
const SortableDrag = React.lazy(() => import("./sortable-drag"));

/** Never changes after the first client render, so it never needs to notify. */
const subscribeNever = () => () => {};
const yes = () => true;
const no = () => false;

export interface SortableEntry {
  id: string;
  /**
   * What this item is called.
   *
   * Required, and it is the reason this component takes entries rather than
   * children: three rows of *Move earlier* are three buttons a screen reader
   * cannot tell apart, and "moved to position 3 of 9" is not a sentence about
   * anything unless it says what moved. `MediaField` learned this and every
   * source block for this component got it wrong the same way.
   */
  name: string;
  /** What the row draws. */
  content: React.ReactNode;
}

export interface SortableListProps extends Omit<React.ComponentPropsWithoutRef<"ul">, "children"> {
  items: readonly SortableEntry[];
  /**
   * The whole new ordering, which is the shape every reorder endpoint here
   * takes: `fieldIds`, `blockIds`, `orderedIds`, `orderedItemIds` are four
   * names for one array. A delta would make each caller rebuild it.
   */
  onReorder: (orderedIds: string[]) => void;
  /** A row per line, or a grid of cards. */
  layout?: "list" | "grid";
  /**
   * What the pointer grabs: a grip beside the item, or the item itself.
   *
   * `"grip"` is the default and the safer one. A whole card that starts a drag
   * carries `touch-action: none`, which means a finger on it **cannot scroll
   * the page** — two of the six source blocks did this to a grid, turning it
   * into a dead zone on a phone. With a grip, only the grip is inert.
   */
  grab?: "grip" | "item";
  /**
   * Arranging is off. The rows stay readable and keep their tab order; nothing
   * on them offers a change — `schema-forms`' rule that a control existing only
   * to mutate is absent rather than greyed out.
   */
  readOnly?: boolean;
}

/**
 * A flat list whose order somebody decides, by keyboard first and by drag second.
 *
 * ## Why the keyboard is not the drag's fallback
 *
 * Every one of the six sources this came from wired `PointerSensor` and nothing
 * else, so all six were mouse-only — and `@dnd-kit` is not why: it ships a
 * keyboard sensor they did not use. This base had already answered the question
 * twice, in `MediaField` and `DashboardGrid`: **Move earlier / Move later,
 * named for the item, with a live region saying where it landed.** That is the
 * grammar here, so an operator meets one of them rather than three.
 *
 * `TreeView`'s Alt+Arrow is the third, and it stays where it is: it moves a node
 * *between levels* as well as between siblings, which a flat list has none of.
 *
 * ## The two things a reorder gets wrong that are not the arithmetic
 *
 * - **React reorders the rows by moving DOM nodes, and moving the node that
 *   holds focus blurs it.** So the button that was pressed has to be found
 *   again after the commit — not only at the ends of the list, where the move
 *   also disables it. Same rescue as `MediaField`, same reason.
 * - **A move nobody can hear is a move a keyboard user cannot verify.** The
 *   live region says the name and the landing position, never the key pressed.
 */
export const SortableList = React.forwardRef<HTMLUListElement, SortableListProps>(
  function SortableList(
    { items, onReorder, layout = "list", grab = "grip", readOnly = false, className, ...props },
    ref,
  ) {
    const t = useTranslations("sortable");
    // The drag layer is client-only and is asked for *after* hydration rather
    // than during it: a `DndContext` the server rendered and the browser did
    // not is a mismatch, and rule 8 exists in this repository because one of
    // those shipped.
    //
    // `useSyncExternalStore` with a server snapshot of `false`, which is the
    // pattern every other client-only fact here uses — `useMediaQuery`,
    // `useIsMac`, `useThemeVersion`. The effect-and-setState spelling of the
    // same thing is a lint error, and rightly: it is a cascading render where
    // this is one.
    const hydrated = React.useSyncExternalStore(subscribeNever, yes, no);
    const [announcement, setAnnouncement] = React.useState("");
    const ids = React.useMemo(() => items.map((item) => item.id), [items]);

    // Where focus goes when the button under it stops existing where it was.
    // Keyed `<id>:<action>`; the effect takes the first candidate that is
    // there and enabled, which is `MediaField`'s and `Pagination`'s pattern.
    const buttons = React.useRef(new Map<string, HTMLButtonElement>());
    const rescue = React.useRef<string[] | null>(null);
    const register = (key: string) => (node: HTMLButtonElement | null) => {
      if (node) buttons.current.set(key, node);
      else buttons.current.delete(key);
    };

    // Keyed on the order rather than on a count: the rescue must run once the
    // new order has landed, and between the click and that the buttons it wants
    // to focus have not been rendered yet.
    const order = ids.join("\n");
    React.useEffect(() => {
      const wanted = rescue.current;
      if (!wanted) return;
      rescue.current = null;
      for (const key of wanted) {
        const target = buttons.current.get(key);
        if (target && !target.disabled) {
          target.focus();
          return;
        }
      }
    }, [order]);

    const commit = (id: string, outcome: MoveOutcome | null) => {
      if (!outcome) return;
      const item = items.find((candidate) => candidate.id === id);
      setAnnouncement(
        t("moved", {
          name: item?.name ?? id,
          position: outcome.position,
          total: outcome.total,
        }),
      );
      onReorder(outcome.order);
    };

    const step = (id: string, delta: number) => {
      // The pressed arrow first, then the row's other one — the move may have
      // landed the row at an end and disabled the very button being held.
      rescue.current =
        delta < 0 ? [`${id}:earlier`, `${id}:later`] : [`${id}:later`, `${id}:earlier`];
      commit(id, moveBy(ids, id, delta));
    };

    // One row, and one wrapper, written once and called by both branches. The
    // drag layer renders the rows itself — `useSortable` only works under a
    // `DndContext` — so if these were two pieces of code they would be two
    // pieces of code that could disagree, which is the defect this component's
    // own entry warns about one level up.
    const renderRow = (id: string, drag: ItemDrag) => {
      const index = ids.indexOf(id);
      const item = items[index];
      return item ? (
        <Row
          key={id}
          item={item}
          index={index}
          total={items.length}
          grab={grab}
          readOnly={readOnly}
          drag={drag}
          register={register}
          onStep={step}
          t={t}
        />
      ) : null;
    };

    const renderList = (children: React.ReactNode) => (
      <ul
        ref={ref}
        {...props}
        className={cn(
          layout === "grid"
            ? "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
            : "flex flex-col gap-2",
          className,
        )}
      >
        {children}
      </ul>
    );

    const rows = renderList(ids.map((id) => renderRow(id, {})));

    return (
      <div>
        {hydrated && !readOnly ? (
          // The fallback is the list. That is the whole point of the boundary:
          // while the 30 KB is on its way, the rows are on screen and the
          // buttons work.
          <React.Suspense fallback={rows}>
            <SortableDrag
              ids={ids}
              layout={layout}
              onDrop={(id, overId) => {
                // A drop lands where it lands; nothing was disabled and nothing
                // was pressed, so there is no button to rescue.
                rescue.current = null;
                commit(id, moveOver(ids, id, overId));
              }}
              labels={{
                instructions: t("instructions"),
                lifted: (name) => t("lifted", { name }),
                over: (name, target) => t("over", { name, target }),
                dropped: (name, target) => t("dropped", { name, target }),
                cancelled: t("cancelled"),
                nameOf: (id) => items.find((item) => item.id === id)?.name,
                overlayFor: (id) => items.find((item) => item.id === id)?.content,
              }}
              renderRow={renderRow}
              renderList={renderList}
            />
          </React.Suspense>
        ) : (
          rows
        )}

        {/* Below the list rather than above it, and `polite`: the move has
            already happened, so interrupting is telling somebody about a thing
            they did on purpose. */}
        <p aria-live="polite" className="sr-only">
          {announcement}
        </p>
      </div>
    );
  },
);

function Row({
  item,
  index,
  total,
  grab,
  readOnly,
  // Destructured in the parameter rather than read as `drag.setNode` in the
  // JSX: `react-hooks` reads a property access feeding a `ref` prop as an
  // access to a ref's value during render, whatever the property is called.
  drag: { setNode, style, handleProps, dragging },
  register,
  onStep,
  t,
}: {
  item: SortableEntry;
  index: number;
  total: number;
  grab: "grip" | "item";
  readOnly: boolean;
  /** Empty until the drag chunk lands, which is most of the point. */
  drag: ItemDrag;
  register: (key: string) => (node: HTMLButtonElement | null) => void;
  onStep: (id: string, delta: number) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
}) {
  return (
    <li
      ref={setNode}
      style={style}
      {...(grab === "item" && !readOnly ? handleProps : {})}
      className={cn(
        "border-border bg-surface rounded-control flex items-center gap-3 border px-3 py-2",
        // `touch-none` only where the pointer actually grabs. On the whole row
        // it would stop a finger scrolling the page — which is what two of the
        // six source blocks did to a grid.
        grab === "item" && !readOnly && "cursor-grab touch-none active:cursor-grabbing",
        dragging && "opacity-50",
      )}
    >
      {!readOnly && grab === "grip" && (
        // A pointer affordance and nothing else: no role, no tab stop, hidden
        // from the accessibility tree, because the keyboard path is the two
        // buttons at the other end of the row.
        <span
          {...handleProps}
          aria-hidden="true"
          className="text-foreground-subtle shrink-0 cursor-grab touch-none active:cursor-grabbing"
        >
          <GripVertical className="size-4" />
        </span>
      )}

      <div className="min-w-0 flex-1">{item.content}</div>

      {!readOnly && (
        <div className="flex shrink-0 items-center gap-1">
          <MoveButton
            ref={register(`${item.id}:earlier`)}
            label={t("move-earlier", { name: item.name })}
            disabled={index === 0}
            onClick={() => onStep(item.id, -1)}
          >
            <ArrowUp aria-hidden="true" className="size-4" />
          </MoveButton>
          <MoveButton
            ref={register(`${item.id}:later`)}
            label={t("move-later", { name: item.name })}
            disabled={index === total - 1}
            onClick={() => onStep(item.id, 1)}
          >
            <ArrowDown aria-hidden="true" className="size-4" />
          </MoveButton>
        </div>
      )}
    </li>
  );
}

/**
 * Disabled rather than absent, which is the opposite of the rule beside it.
 *
 * `schema-forms` says a control that exists only to mutate is absent rather
 * than greyed out — and that is why the whole pair disappears under `readOnly`.
 * At the ends of a list it is the other way round: the button is still an offer
 * the list *will* honour a moment from now, and removing it would move every
 * other button on the row sideways each time an item reached an end.
 */
const MoveButton = React.forwardRef<
  HTMLButtonElement,
  { label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }
>(function MoveButton({ label, disabled, onClick, children }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "text-foreground-subtle hover:text-foreground hover:bg-surface-raised",
        "focus-visible:outline-ring rounded-control inline-flex size-8 items-center justify-center",
        "focus-visible:outline-2 focus-visible:outline-offset-2",
        "disabled:pointer-events-none disabled:opacity-40",
      )}
    >
      {children}
    </button>
  );
});
