"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { useIndicatorBox } from "@/components/ui/sliding-indicator";
import { cn } from "@/lib/cn";

/**
 * Tabs.
 *
 * `activationMode` is the decision worth making per use. The default,
 * `automatic`, selects as the arrow key lands — right for cheap panels. Pass
 * `manual` when selecting costs something (a fetch, a chart re-render):
 * arrowing then moves without selecting until Enter or Space, so a keyboard
 * user crossing five tabs does not fire five requests.
 *
 * Arrow direction follows `DirectionProvider`, so in a right-to-left panel the
 * left arrow moves to the next tab. That is why the app wraps once at the root
 * rather than flipping keys per call site.
 */
export const Tabs = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Root>
>(function Tabs({ className, ...props }, ref) {
  /**
   * `min-w-0`, because the list below only scrolls if this box has a width.
   *
   * `TabsList` caps itself at `max-w-full` and scrolls what does not fit, and
   * that is the whole of `responsive`'s answer for a tab list on a phone — but
   * a percentage is a percentage *of this element*, and a flex item defaults to
   * `min-width: auto`, which floors it at the widest thing inside it. So in a
   * flex row a nine-tab list sized this root to its own max-content, the cap
   * resolved against that, and nothing ever scrolled: measured at 375,
   * a 602px root in a 343px box, with the page scrolling sideways instead.
   *
   * It costs nothing where the parent is a block — the width was already
   * definite there, which is why this was invisible until a tab list was put
   * beside something.
   */
  return <TabsPrimitive.Root ref={ref} {...props} className={cn("min-w-0", className)} />;
});

const tabsListVariants = cva(
  [
    // `relative` so the sliding indicator is placed in this box — and, since
    // the box scrolls, in its content, where it moves with its tab.
    "relative flex items-center",
    // A tab list that does not fit scrolls itself rather than wrapping into
    // two rows or pushing the page sideways. `responsive` asks for exactly
    // this on a detail page whose tabs outgrow a phone. The scrollbar is
    // hidden because the tabs are the affordance.
    "max-w-full overflow-x-auto no-scrollbar",
  ],
  {
    variants: {
      variant: {
        /** An underline under the active tab. The default for page-level tabs. */
        line: "gap-6 border-b border-border-strong",
        /** A pill inside a tray. For switching a view in place, inside a card. */
        segmented: "gap-0.5 rounded-panel bg-surface-raised p-0.5",
        /**
         * The tabs of a whole page: `line` from `md`, and below it a row of
         * pills a thumb can hit, scrolled sideways. The shells use this one.
         */
        page: "max-md:gap-2 max-md:py-0.5 md:gap-6 md:border-b md:border-border-strong",
      },
      orientation: {
        horizontal: "",
        // A vertical list scrolls on the block axis, or not at all.
        vertical: "flex-col overflow-x-visible",
      },
    },
    defaultVariants: { variant: "line", orientation: "horizontal" },
  },
);

const tabsTriggerVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap text-theme-sm font-medium transition-colors",
    /**
     * `relative` so anything absolutely positioned inside a trigger is
     * contained by it — and the thing that is, in practice, is `sr-only`.
     *
     * Tailwind's `sr-only` is `position: absolute`, and an absolutely
     * positioned element is clipped by a scroll container only when that
     * container is inside its containing block chain. `TabsList` scrolls
     * horizontally by design; without a positioned trigger, a screen-reader
     * note in the ninth tab takes its containing block from somewhere up the
     * page, escapes the list's clip at its static position — 1,300px along a
     * scrolled strip — and **the page itself scrolls sideways**, which
     * `responsive` forbids outright.
     *
     * Found by `catalogue.spec.ts`, which reported the body 941px too wide at
     * 375 with every visible candidate correctly inside the scroller: an
     * `sr-only` span is 1px and invisible, so nothing else could have. It is
     * not a hypothetical either — `NumberValue` puts the exact figure in an
     * `sr-only` span whenever it shortens one, so any tab carrying a count
     * over 10,000 does this.
     *
     * No visual effect: `position: relative` with no offsets moves nothing,
     * and with `z-index: auto` it opens no stacking context.
     */
    "relative",
    "text-foreground-muted disabled:pointer-events-none disabled:opacity-50",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
  ],
  {
    variants: {
      variant: {
        line: [
          // -1px so the active underline sits on the list's own border rather
          // than under it, which would read as two lines.
          "-mb-px border-b-2 border-transparent px-1 py-3",
          // Never compress: a line list that does not fit scrolls, and a tab
          // squeezed to three characters is not a tab.
          "shrink-0",
          "hover:text-foreground",
          "data-[state=active]:text-primary-strong",
        ],
        segmented: [
          "w-full rounded-control px-3 py-2",
          "hover:text-foreground",
          "data-[state=active]:text-foreground",
        ],
        page: [
          "group/tab shrink-0 data-[state=inactive]:hover:text-foreground",
          "max-md:min-h-10 max-md:rounded-chip max-md:border max-md:border-border-strong max-md:px-4",
          // The chosen pill is see-through, for the indicator behind it.
          "max-md:data-[state=inactive]:bg-surface max-md:data-[state=active]:border-transparent max-md:data-[state=active]:text-surface",
          "md:-mb-px md:border-b-2 md:border-transparent md:px-1 md:py-3 md:data-[state=active]:text-primary-strong",
        ],
      },
      /**
       * Whether the trigger marks itself as chosen, or the list's sliding
       * indicator does it for it. The trigger's own mark stays until
       * the indicator has been measured, so the server's HTML and the first
       * frame still show which tab is chosen; after that one moving mark
       * replaces the one that jumped.
       */
      sliding: { true: "", false: "" },
    },
    compoundVariants: [
      { variant: "line", sliding: false, class: "data-[state=active]:border-primary" },
      {
        variant: "page",
        sliding: false,
        class: "max-md:data-[state=active]:bg-foreground md:data-[state=active]:border-primary",
      },
      {
        variant: "segmented",
        sliding: false,
        class: "data-[state=active]:bg-surface data-[state=active]:shadow-theme-xs",
      },
    ],
    defaultVariants: { variant: "line", sliding: false },
  },
);

/**
 * The chosen tab's mark, drawn once for the list and moved.
 *
 * The same box as the trigger it covers, so a line tab's underline is the
 * trigger's own `border-b-2` drawn by the indicator instead — in the same
 * place, at the same width, whatever the trigger's padding is.
 */
const tabsIndicatorVariants = cva(
  // `transition-all` for `toggle-group.tsx`'s reason: naming the four moving
  // properties is an arbitrary value `no-literals` refuses.
  "pointer-events-none absolute transition-all duration-200 ease-out",
  {
    variants: {
      variant: {
        line: "border-b-2 border-primary",
        segmented: "rounded-control bg-surface shadow-theme-xs",
        page: "max-md:rounded-chip max-md:bg-foreground md:border-b-2 md:border-primary",
      },
    },
    defaultVariants: { variant: "line" },
  },
);

/** A count beside a `page` tab's label, which has to stay readable on the filled pill. */
export const TAB_COUNT_CLASS =
  "text-foreground-subtle max-md:group-data-[state=active]/tab:text-inherit";

/** Exported so a consumer can reuse the map rather than re-derive the strings. */
export { tabsListVariants, tabsTriggerVariants };

type ListVariant = VariantProps<typeof tabsListVariants>["variant"];

// The variant is chosen on the list and read by every trigger under it. Passing
// it to each trigger by hand is how a set of tabs ends up half underlined.
// `sliding` travels with it: the list is what knows whether its indicator is on
// screen yet.
const TabsVariantContext = React.createContext<{ variant: ListVariant; sliding: boolean }>({
  variant: "line",
  sliding: false,
});

export const TabsList = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> & VariantProps<typeof tabsListVariants>
>(function TabsList({ className, variant = "line", orientation, children, ...props }, ref) {
  // Every tab list slides; there is no prop to ask for the jump, because the
  // jump was never a choice — the indicator is what lets the eye follow a
  // change it did not cause, such as `DetailShell` switching tab from the URL.
  const { ref: listRef, box } = useIndicatorBox(true, '[role="tab"][data-state="active"]');

  // Radix wants the ref and so does the measurement.
  const mergedRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      listRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref, listRef],
  );

  const context = React.useMemo(() => ({ variant, sliding: box !== null }), [variant, box]);

  return (
    <TabsVariantContext.Provider value={context}>
      <TabsPrimitive.List
        ref={mergedRef}
        {...props}
        className={cn(tabsListVariants({ variant, orientation }), className)}
      >
        {box ? (
          <span
            aria-hidden="true"
            className={tabsIndicatorVariants({ variant })}
            // Logical properties in a style object, because these are numbers
            // measured per render and there is no utility scale for them.
            style={{
              insetInlineStart: box.inlineStart,
              insetBlockStart: box.blockStart,
              inlineSize: box.inlineSize,
              blockSize: box.blockSize,
            }}
          />
        ) : null}
        {/* After the indicator, so every trigger paints over it without a
            z-index: triggers are positioned, and positioned siblings stack in
            document order. */}
        {children}
      </TabsPrimitive.List>
    </TabsVariantContext.Provider>
  );
});

export const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(function TabsTrigger({ className, ...props }, ref) {
  const { variant, sliding } = React.useContext(TabsVariantContext);
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      {...props}
      className={cn(tabsTriggerVariants({ variant, sliding }), className)}
    />
  );
});

export const TabsContent = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(function TabsContent({ className, ...props }, ref) {
  return (
    <TabsPrimitive.Content
      ref={ref}
      {...props}
      className={cn(
        "focus-visible:outline-ring mt-4 focus-visible:outline-2 focus-visible:outline-offset-2",
        className,
      )}
    />
  );
});
