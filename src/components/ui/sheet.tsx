"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cva, type VariantProps } from "class-variance-authority";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { DIALOG_ACTIONS_CLASS, DIALOG_CLOSE_CLASS } from "@/components/ui/dialog-parts";
import { usePortalContainer } from "@/components/ui/portal-container";
import {
  SHEET_HANDLE_COARSE_CLASS,
  sheetDismissed,
  sheetDragAxis,
  sheetDragConstraints,
  type SheetSide,
} from "@/components/ui/sheet-dismiss";
import { NO_OVERFLOW } from "@/components/ui/scroll-overflow";
import { useScrollOverflow } from "@/hooks/useScrollOverflow";
import { HeadingLevelProvider } from "@/components/ui/heading-level";
import { scrollRegionWhen } from "@/components/ui/scroll-region";
import { cn } from "@/lib/cn";
import { m, useDragControls } from "@/lib/motion";

/**
 * The one fact a `SheetBody` cannot see for itself: whether a footer follows
 * it.
 *
 * Reported through context rather than inferred from `React.Children`, which
 * would break the moment a footer arrived wrapped in anything — the same
 * bargain `ModalPanelContext` strikes for the close button that has already
 * taken a header's corner.
 *
 * It is needed for one line and one line only. The body draws a divider on
 * whichever of its edges has content out of view; the footer draws one at its
 * own block-start whether or not anything scrolls, because that boundary is
 * true either way. Where both would draw, the reader gets a 2px line made of
 * two 1px borders, so the body yields — the footer's is the older claim and
 * the more general one.
 */
interface SheetPanelContextValue {
  hasFooter: boolean;
  setHasFooter: (value: boolean) => void;
}

const SheetPanelContext = React.createContext<SheetPanelContextValue | null>(null);

/**
 * A panel that slides in from an edge.
 *
 * A Dialog underneath, so it gets the focus trap, the Escape handling and the
 * scroll lock for free — a sheet is a modal that happens to be attached to an
 * edge, and hand-rolled ones almost always forget one of the three.
 *
 * `side` is **logical**: `start` and `end` follow reading direction, so the
 * filter sheet opens from the right in a Persian panel without any call site
 * saying so. Only `bottom` and `top` are physical, because the block axis does
 * not mirror.
 *
 * It is dragged shut by its handle, and it has a **body and a footer** — both
 * added earlier, and both are the same finding one step apart. The handle had
 * been drawn since the component was written and had never been attached to
 * anything, and the scrolling region every call site needs was every call
 * site's to remember. See `SheetBody` and the handle below for what each was
 * costing.
 *
 * The four source blocks are the same shape a third time, and two of the three
 * things they each rebuild by hand were already answered. What was
 * left: the body says nothing about having been scrolled, and the footer could
 * hold actions and nothing else. `SheetBody`'s divider and `SheetFooter`'s
 * `summary` are those two; the measurements behind both are on each.
 */
export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;

const sheetVariants = cva(
  // `sheet-motion` slides it in from its side and back out. The side is
  // chosen by the `sheet-from-*` utility each variant adds.
  "fixed z-modal flex flex-col bg-surface shadow-theme-lg focus:outline-none sheet-motion",
  {
    variants: {
      side: {
        bottom:
          "inset-x-0 bottom-0 max-h-sheet rounded-t-sheet border-t border-border-strong sheet-from-bottom",
        top: "inset-x-0 top-0 max-h-sheet rounded-b-sheet border-b border-border-strong sheet-from-top",
        start: "inset-y-0 start-0 w-80 max-w-sheet border-e border-border-strong sheet-from-start",
        end: "inset-y-0 end-0 w-80 max-w-sheet border-s border-border-strong sheet-from-end",
      },
    },
    defaultVariants: { side: "bottom" },
  },
);

export interface SheetContentProps
  extends
    Omit<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>, "onDragEnd">,
    VariantProps<typeof sheetVariants> {
  /** Required: a sheet with no accessible name announces as "dialog". */
  title: string;
  /** Hide the title visually while keeping it for screen readers. */
  hideTitle?: boolean;
  description?: string;
  /** A glyph beside the title, usually a `ModalMedallion`. Decoration. */
  icon?: React.ReactNode;
  /** Takes the whole screen: for a long form or a table on a phone. */
  full?: boolean;
  /** Accessible name for the close button. Required — it is icon-only. */
  closeLabel: string;
}

/**
 * The bar on the sheet's free edge, and the thing that drags it shut.
 *
 * **It used to be a lie.** It was drawn from the day the component was written,
 * under a comment saying it was "the affordance that says 'this is a sheet, and
 * it can go away' … a thumb should not have to guess" — and it was decoration
 * with no drag target anywhere in the panel. Measured before this change:
 * `touch-action: auto`, zero drag targets, and no handle at all on `start` or
 * `end`, which is the side both blocks were.
 *
 * **It is the only thing that drags, deliberately.** A sheet's body scrolls, and
 * a body that scrolls on the same axis the panel drags on makes every pull
 * ambiguous — the gesture either steals the scroll or never fires. Native
 * bottom sheets answer this with a grabber and so does this: `dragListener` is
 * off on the panel and the handle starts the gesture by hand, so a drag inside
 * the body is a scroll and nothing else.
 *
 * **It stays `aria-hidden`, and is not focusable.** A grabber is a pointer
 * affordance, and the non-gesture equivalent `a11y-rtl` asks for already exists
 * three times over: Escape, the close button beside this, and a click on the
 * backdrop. Making it a `button` was tried and refused — pressing Enter on a
 * grab bar can only either do nothing, which is a focus stop that wastes a
 * keyboard user's time, or close the sheet, which puts a second control named
 * "Close" in a dialog that already has one.
 *
 * `touch-none` is what stops the browser scrolling the page instead of handing
 * the gesture over. Without it the drag works with a mouse and does nothing at
 * all under the thumb it was built for.
 *
 * **The one cost, measured rather than left to be discovered.** On `start` and
 * `end` the handle is positioned over the panel's inline edge rather than
 * sitting in the flex flow, so under a coarse pointer its 44px target overlaps
 * the body's text column by **24px, over an 80px band at the panel's vertical
 * centre** — and inside that region a touch-drag grabs the sheet instead of
 * scrolling. `bottom` and `top` have no overlap at all: there the handle is a
 * flex child above the header, and the body never reaches it.
 *
 * Left as it is, deliberately. Every alternative moves the conflict rather than
 * removing it — a 44px gutter on every inline sheet pays a permanent width cost
 * for a rare collision; straddling the panel edge puts half the target over the
 * scrim, where a tap would otherwise dismiss; and restructuring the panel into a
 * row for two of its four sides gives the component two layouts. What actually
 * happens in the region is that the sheet moves and springs back unless the pull
 * passes the threshold, which is recoverable and not destructive.
 */
function SheetHandle({
  side,
  onStart,
}: {
  side: SheetSide;
  onStart: (event: React.PointerEvent) => void;
}) {
  const block = side === "bottom" || side === "top";
  return (
    <span
      aria-hidden="true"
      onPointerDown={onStart}
      className={cn(
        "group flex shrink-0 touch-none items-center justify-center p-2",
        "cursor-grab active:cursor-grabbing",
        SHEET_HANDLE_COARSE_CLASS,
        // The free edge is the one facing into the viewport, which is the
        // opposite of the edge the sheet came in from. A `top` sheet's grab bar
        // belongs on its lower edge; before this it was drawn on its upper one,
        // flush against the screen edge, where no thumb can reach it.
        block ? "mx-auto" : "absolute top-1/2 -translate-y-1/2",
        side === "bottom" && "order-first",
        side === "top" && "order-last",
        side === "start" && "end-0",
        side === "end" && "start-0",
      )}
    >
      <span
        className={cn(
          "bg-border-strong group-hover:bg-foreground-subtle rounded-full transition-colors",
          block ? "h-1 w-10" : "h-10 w-1",
        )}
      />
    </span>
  );
}

export const SheetContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  SheetContentProps
>(function SheetContent(
  {
    className,
    side = "bottom",
    title,
    hideTitle,
    description,
    icon,
    full,
    closeLabel,
    children,
    ...props
  },
  ref,
) {
  /**
   * `cva` types a variant as nullable — a caller may pass `side={null}` to mean
   * "the default" — so the destructured default above does not narrow it. Every
   * piece of the drag arithmetic wants one of four sides and not a fifth, so it
   * is resolved once here rather than defended against four times below.
   */
  const edge: SheetSide = side ?? "bottom";
  const container = usePortalContainer();
  const controls = useDragControls();
  const panelRef = React.useRef<HTMLDivElement | null>(null);
  const closeRef = React.useRef<HTMLButtonElement | null>(null);
  /**
   * Read off the panel rather than passed in, because the writing direction
   * decides which physical edge `start` landed on and only the DOM knows what
   * the `DirectionProvider` above resolved to.
   */
  const [rtl, setRtl] = React.useState(false);

  const [hasFooter, setHasFooter] = React.useState(false);
  const panel = React.useMemo<SheetPanelContextValue>(
    () => ({ hasFooter, setHasFooter }),
    [hasFooter],
  );

  const handle = React.useCallback(
    (event: React.PointerEvent) => controls.start(event),
    [controls],
  );

  return (
    <DialogPrimitive.Portal container={container}>
      <DialogPrimitive.Overlay className="z-modal bg-overlay data-[state=open]:animate-dialog-fade-in data-[state=closed]:animate-dialog-fade-out fixed inset-0" />
      <DialogPrimitive.Content ref={ref} {...props} asChild>
        <m.div
          ref={(node: HTMLDivElement | null) => {
            panelRef.current = node;
            if (node) setRtl(getComputedStyle(node).direction === "rtl");
          }}
          drag={sheetDragAxis(edge)}
          dragControls={controls}
          // The panel itself listens for nothing; only the handle starts a
          // drag. See `SheetHandle` — this is what keeps a pull inside the body
          // a scroll.
          dragListener={false}
          dragConstraints={sheetDragConstraints(edge, rtl)}
          dragElastic={0.2}
          dragMomentum={false}
          // Springs back when the drag did not go far enough. Under
          // `prefers-reduced-motion` the provider's `reducedMotion="user"`
          // turns this into a jump, which is the correct reading of the
          // preference: the panel still returns, it just does not travel.
          dragSnapToOrigin
          onDragEnd={(_event, info) => {
            const panel = panelRef.current;
            if (!panel) return;
            const box = panel.getBoundingClientRect();
            const extent = sheetDragAxis(edge) === "y" ? box.height : box.width;
            if (
              !sheetDismissed({
                side: edge,
                rtl,
                offset: info.offset,
                velocity: info.velocity,
                extent,
              })
            ) {
              return;
            }
            /**
             * Closed by clicking the panel's own close button — literally the
             * thing the gesture is a shortcut for, so there is one close path
             * and not two. Synthesising an Escape keydown would also work and
             * was rejected: it reaches Radix through a document-level listener
             * that belongs to whichever layer is topmost, so a sheet with a
             * menu open inside it would have dismissed the menu instead.
             *
             * The exit is the one every dismissal route shares: the
             * panel slides out to its edge through `sheet-motion`, and because
             * that keyframe animates `translate` while the drag writes
             * `transform`, a dragged sheet leaves from where the finger let go
             * rather than snapping back first. One exit for four routes is
             * what `menu-parts.tsx` asks of the menus.
             */
            closeRef.current?.click();
          }}
          className={cn(
            sheetVariants({ side: edge }),
            full && "h-dvh max-h-dvh rounded-none",
            className,
          )}
        >
          <SheetHandle side={edge} onStart={handle} />

          <div className="flex shrink-0 items-start justify-between gap-3 px-5 pt-4">
            <div className="flex min-w-0 items-start gap-2.5">
              {icon}
              <DialogPrimitive.Title
                className={cn(
                  hideTitle && "sr-only",
                  "text-theme-lg text-foreground min-w-0 font-bold",
                  icon && "pt-1.5",
                )}
              >
                {title}
              </DialogPrimitive.Title>
            </div>
            <DialogPrimitive.Close
              ref={closeRef}
              aria-label={closeLabel}
              className={DIALOG_CLOSE_CLASS}
            >
              <X aria-hidden="true" className="size-4.5" />
            </DialogPrimitive.Close>
          </div>
          {description ? (
            <DialogPrimitive.Description className="text-theme-xs text-foreground-subtle leading-prose shrink-0 px-5 pt-1">
              {description}
            </DialogPrimitive.Description>
          ) : (
            // Radix warns when a dialog has no description; saying "there is
            // none" is the documented way to mean it on purpose.
            <DialogPrimitive.Description className="sr-only" />
          )}
          <SheetPanelContext.Provider value={panel}>
            {/* Under the sheet's own `h2`, whatever opened it. */}
            <HeadingLevelProvider level={3}>{children}</HeadingLevelProvider>
          </SheetPanelContext.Provider>
        </m.div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
});

export interface SheetBodyProps extends React.ComponentPropsWithoutRef<"div"> {
  /**
   * This region takes the leftover height and scrolls, so the header, the
   * handle and the footer stay put.
   *
   * `min-h-0` is the half that is easy to leave out and impossible to see: a
   * flex child's minimum size is its content, so without it the body grows to
   * fit and the sheet draws straight past the edge it slid in from. It is the
   * same line `ModalBody` and `PopoverBody` need, for the same reason.
   */
  scroll?: boolean;
}

/**
 * The content region of a sheet.
 *
 * **This exists because it was every call site's to remember, and one of four
 * did not.** `SheetContent` caps at `max-h-sheet` and has `overflow: visible`,
 * so anything taller is drawn past the panel's own edge with nothing to scroll.
 * Three call sites here wrote their own `overflow-y-auto` by hand and
 * `filter-bar.tsx` wrote none — measured on `/catalog/FilterBar` at 740×360
 * with a realistic filter count: a 306px panel holding 690px of controls, the
 * last of them 385px below the viewport and reachable by nothing.
 *
 * It is the decision `Modal` already made. Its `layout: "sections"` comment
 * says all eight sources it was ported from re-invented the header, the body
 * and the footer, each slightly differently, and that *a surface that looks
 * different depending on who assembled it is a defect, not a variant*. `Sheet`
 * is the same Dialog underneath and never got it; both blocks are that
 * shape.
 *
 * There is no `SheetHeader` to go with these two, and that is not an omission:
 * `SheetContent` renders its own heading from `title`, because a sheet with no
 * accessible name announces as bare "dialog" and the wiring a component cannot
 * forget is the wiring it never writes.
 *
 * ## The divider, and why it is not the border the sources drew
 *
 * Two of the four blocks put a `border-b` on the header by hand —
 * upstream ships none, so both authors hit the same thing. What they hit is
 * this, measured on `/catalog/Sheet` at `side=end`, `state=long`, 1280x720:
 * the header's block-end and the body's block-start are **both at 52px**, the
 * header paints nothing and the panel is `rgb(255,255,255)` under it, and the
 * body has no border. At `scrollTop: 336` — the body's `py-4` plus sixteen
 * 20px lines — **no line is clipped at the boundary**, so 336px of content is
 * above the fold and the panel is pixel-identical to the same panel at the top
 * of its content. The one remaining tell is the overlay scrollbar, which says
 * *this scrolls*, not *you are not at the top*, and which fades away on most
 * platforms.
 *
 * A static border says that too, and says it in a three-line sheet where there
 * is nothing above to separate — a divider between a heading and the one
 * paragraph it introduces. So the line is drawn from the scroll position
 * instead, on whichever edge has content out of view, and `scroll-overflow.ts`
 * holds the part of that which can be wrong.
 *
 * `hasFooter` is why the block-end line is conditional and the block-start one
 * is not: see `SheetPanelContext`.
 */
export function SheetBody({ scroll, className, onScroll, ...props }: SheetBodyProps) {
  const t = useTranslations("common");
  const panel = React.useContext(SheetPanelContext);
  const hasFooter = panel?.hasFooter ?? false;
  const ref = React.useRef<HTMLDivElement | null>(null);
  /**
   * The measuring moved to `useScrollOverflow`, when `ScrollArea`
   * needed the same three decisions — the identity bail-out, the layout
   * effect, the missing dependency array — and the alternative was writing
   * them a second time. The arithmetic was already shared; this is the React
   * half of it.
   */
  const { overflow: hidden, measure } = useScrollOverflow(ref, scroll);

  /**
   * Derived at the read rather than reset in an effect.
   *
   * A caller that turns `scroll` off leaves the last measurement in state, and
   * clearing it from an effect is `react-hooks/set-state-in-effect` — an error
   * in this config, and the right call: this is a value, not a
   * synchronisation.
   */
  const shown = scroll ? hidden : NO_OVERFLOW;

  return (
    <div
      ref={ref}
      onScroll={(event) => {
        measure();
        onScroll?.(event);
      }}
      // A scrolling region owes a keyboard a tab stop — `TableScroll`'s
      // paragraph, and what axe reports as `scrollable-region-focusable`. It
      // took opening the surfaces for the sweep to reach a body that only
      // scrolls once the sheet is open. And a stop is a named region, so it
      // says what it scrolls.
      {...scrollRegionWhen(Boolean(scroll), t("scroll-content"))}
      className={cn(
        "px-5 py-4",
        scroll && [
          "min-h-0 flex-1 overflow-y-auto",
          "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
          // A body that scrolls never needs to shrink what is in it.
          // Callers lay it out as a flex column, and a flex column fits its
          // items to the box by shrinking them — which an item with an
          // explicit `min-h-*` allows below its own content, because the
          // minimum replaces the automatic one. `FilterBar`'s multi-select,
          // two lines of chips in a 44px field, was crushed to one line at
          // 720px and drew its input under the next filter's trigger. Whatever
          // does not fit is what the scroll is for.
          "*:shrink-0",
        ],
        // `border-strong`, for `SheetFooter`'s reason: the plain border token
        // on `surface` measures 1.08:1 in the dark theme, and a divider that
        // cannot be seen is not a divider.
        shown.before && "border-border-strong border-t",
        shown.after && !hasFooter && "border-border-strong border-b",
        className,
      )}
      {...props}
    />
  );
}

export interface SheetFooterProps extends React.ComponentPropsWithoutRef<"div"> {
  /**
   * How **the actions** are arranged. It has always meant that, and until recently
   * it could not: everything handed to this component was one row, so a footer
   * carrying anything else arranged that too.
   *
   * `end` gathers the actions on the trailing edge, which mirrors with the
   * reading direction. `fill` spans them equally, which is what a sheet on a
   * phone usually wants: a grid rather than `flex-1` on each child, because a
   * grid gives every column the same width whatever is written in it — a footer
   * whose one action is 70px and whose other is 190px has one comfortable
   * target and one that is not.
   */
  layout?: "end" | "fill";
  /**
   * What the actions are about, pinned above them.
   *
   * The gap the third block landed on. Its footer is a subtotal block and
   * then two buttons, and handed to this component as written the block became
   * a **third grid column beside them** under `layout="fill"` — three equal
   * columns, one of them a stack of figures, and nothing errors. The source
   * works around it by throwing `layout` away and writing `flex flex-col` into
   * a `className`, which is the "eight sources each re-invented the footer,
   * slightly differently" failure `modal.tsx`'s own comment records.
   *
   * So it is a slot rather than a child: it sits outside whatever `layout`
   * does, and `SheetSummary` is what usually goes in it.
   */
  summary?: React.ReactNode;
}

/**
 * The actions row, pinned below the body.
 *
 * `border-strong`, not `border`. `menu-parts.tsx` measured the plain border
 * token laid on `surface` in the dark theme at 1.08:1 — a divider inside a
 * surface takes the stronger step or it is not a line at all.
 *
 * The block-end safe-area inset is here rather than at the call site because a
 * bottom sheet's footer is the one thing in this repo guaranteed to sit under a
 * phone's home indicator, and `BottomNav` was passing it by hand.
 *
 * Its border is **static**, where the body's two are not, and the asymmetry is
 * the point rather than an inconsistency: a line under a scrolling region
 * claims *there is more up there*, which is only sometimes true, while the line
 * above a footer claims *these are actions and that was content*, which is true
 * whether or not anything scrolls.
 *
 * The children are wrapped in a row of their own now rather than being
 * laid out by this element directly, so that `summary` can sit outside it. One
 * consequence worth stating because nothing would catch it: a `className` here
 * now dresses the **column**, not the action row. Nothing in this repo passed
 * one.
 *
 * That row is drawn only when there is something in it, so a footer
 * that is all summary is the summary and its rule, with no twelve-pixel gap
 * below the figures for actions that were never passed.
 */
export function SheetFooter({
  layout = "end",
  summary,
  className,
  children,
  ...props
}: SheetFooterProps) {
  const panel = React.useContext(SheetPanelContext);
  const setHasFooter = panel?.setHasFooter;

  /**
   * Whether there is an action row to lay out at all.
   *
   * A footer carrying only a `summary` was not expressible until something
   * needed one: this column has a `gap-3` between its two children, so an
   * empty action row is twelve pixels of nothing under the figures. That is
   * the first caller — a filter sheet whose caller passed a count and whose
   * query has nothing to clear — and the row it does not need should not be
   * reserved.
   *
   * `React.Children.toArray` rather than a null check, because the caller
   * writes `{condition && <Button …/>}` and `false` is a child by the time it
   * arrives here. It strips exactly the nullish and boolean children a
   * conditional produces and keeps everything else.
   */
  const hasActions = React.Children.toArray(children).length > 0;

  // Announcing itself is the whole of what this is for: `SheetBody` draws no
  // line on the edge a footer is about to draw one on. `ModalMedia` registers
  // itself the same way and for the same kind of reason.
  React.useEffect(() => {
    setHasFooter?.(true);
    return () => setHasFooter?.(false);
  }, [setHasFooter]);

  return (
    <div
      className={cn(
        "border-border-strong pb-sheet-footer flex shrink-0 flex-col gap-3 border-t px-5 py-4",
        className,
      )}
      {...props}
    >
      {summary}
      {hasActions && (
        <div
          className={cn(
            DIALOG_ACTIONS_CLASS,
            layout === "fill" ? "grid auto-cols-fr grid-flow-col" : "flex items-center justify-end",
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export interface SheetSummaryItem {
  label: React.ReactNode;
  value: React.ReactNode;
  /**
   * The line the others add up to — drawn above its own rule and in the
   * foreground colour, so the reader's eye stops on the figure that decides
   * whether they press the button.
   *
   * More than one is allowed and is not defended against: a footer summarising
   * two independent things legitimately has two. What it must not become is
   * every row, which would make the emphasis mean nothing — and that is a
   * review's job, not a runtime error's.
   */
  emphasis?: boolean;
}

export interface SheetSummaryProps extends Omit<React.ComponentPropsWithoutRef<"dl">, "children"> {
  items: readonly SheetSummaryItem[];
}

/**
 * The figures a sheet's actions are about.
 *
 * **A `<dl>`, and that is the reason this exists at all rather than being a
 * `<div>` the caller writes.** `component-port` is explicit that key/value
 * pairs are a description list and not a stack of divs, and the source this
 * came from wrote the stack of divs — so a screen reader met six unrelated
 * strings where there were three pairs. It is the `FormField` bargain again:
 * the wiring a component never writes is the wiring it cannot forget.
 *
 * `tabular-nums` on the value because these are almost always figures, and a
 * column of them that jitters as it refreshes is what `a11y-rtl` asks for the
 * class to prevent. The label and value are the caller's words and the
 * caller's formatter — `src/lib/format.ts` owns every number in this repo, and
 * the block this was ported from wrote `$${price.toFixed(2)}`, which is a
 * hardcoded currency and Latin digits in a panel that ships in Persian.
 *
 * Not `StatusReadout`'s list, though that is the repo's other `<dl>`. That one
 * is a floating panel of live readings with its own tone per row; this is a
 * still summary pinned to a footer. Two surfaces, and the shared part is four
 * lines of flex.
 */
export function SheetSummary({ items, className, ...props }: SheetSummaryProps) {
  return (
    <dl className={cn("text-theme-sm flex flex-col gap-1.5", className)} {...props}>
      {items.map((item, index) => (
        <div
          key={index}
          // `items-baseline`, not `items-center`: the label and the value are
          // different sizes and weights on the emphasised row, and centring
          // two different type sizes leaves neither sitting on the line.
          className={cn(
            "flex items-baseline justify-between gap-3",
            item.emphasis
              ? "border-border-strong text-foreground mt-1.5 border-t pt-2.5 font-semibold"
              : "text-foreground-muted",
          )}
        >
          <dt>{item.label}</dt>
          <dd className="tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
