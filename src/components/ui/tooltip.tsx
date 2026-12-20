"use client";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import * as React from "react";

import { usePortalContainer } from "@/components/ui/portal-container";
import { physicalSide, type LogicalSide } from "@/components/ui/logical-side";
import { cn } from "@/lib/cn";

/**
 * Wrap the app once so tooltips share a delay: opening the first costs the full
 * delay, and moving to a neighbour is instant. Per-tooltip providers lose that.
 */
export const TooltipProvider = TooltipPrimitive.Provider;

/**
 * How much weight the hint carries.
 *
 * Three, not the six `StatusChip` and `Badge` declare, and the reduction is the
 * point. A tooltip is optional by construction, so a tone can only be worth
 * having if it changes what the hint is *for*: `warning` is a caution about
 * what the control will do, `danger` is why it will refuse. `success` and
 * `info` are what a neutral hint already says — an outcome belongs to a Toast,
 * and a fact belongs in the words.
 *
 * And the tone is emphasis, never the message. The fill is invisible to a
 * screen reader and ambiguous to a colour-blind reader, so the sentence inside
 * has to say the whole thing on its own — `Combobox` records the same rule for
 * its adornments.
 */
export type TooltipTone = "neutral" | "warning" | "danger";

/**
 * The fill, the ink and the arrow, together.
 *
 * The source this came from painted the bubble with `bg-destructive
 * text-white` and then reached the arrow with
 * `[&>*:last-child]:fill-destructive!` — a guess about which child Radix puts
 * last, enforced with `!important`. The arrow is ours, so it takes the fill
 * directly.
 *
 * `--color-on-*` rather than white: no step of any status family carries both
 * white and near-black, `globals.css` measured which ink each one takes, and
 * white on `--color-warning` is 2.34:1.
 */
const TONE_SURFACE: Record<TooltipTone, string> = {
  neutral: "bg-foreground text-surface",
  warning: "bg-warning text-on-warning",
  danger: "bg-danger text-on-danger",
};

const TONE_ARROW: Record<TooltipTone, string> = {
  neutral: "fill-foreground",
  warning: "fill-warning",
  danger: "fill-danger",
};

/**
 * A tooltip that also opens on tap.
 *
 * Radix opens on hover and on focus. On a phone there is no hover, and focus
 * only arrives after a tap that usually does something else — so a stock
 * tooltip is information that simply does not exist below `lg`. `responsive`
 * is explicit that every hover affordance needs a tap equivalent.
 *
 * So on a coarse pointer the trigger toggles the tooltip on tap. The check is
 * `matchMedia`, read on the client only: reading it during render would make
 * the server guess, and the guess would be wrong half the time.
 *
 * This does not make a tooltip an acceptable home for something the operator
 * needs. It makes the ones that exist reachable.
 */
export function Tooltip({
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Root>) {
  const [open, setOpen] = React.useState(false);
  const [coarse, setCoarse] = React.useState(false);
  const [rtl, setRtl] = React.useState(false);

  React.useEffect(() => {
    const query = window.matchMedia("(pointer: coarse)");
    const sync = () => setCoarse(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const direction = React.useMemo(() => ({ rtl, observe: setRtl }), [rtl]);

  const root = <DirectionContext.Provider value={direction}>{children}</DirectionContext.Provider>;

  if (!coarse) return <TooltipPrimitive.Root {...props}>{root}</TooltipPrimitive.Root>;

  return (
    <TooltipPrimitive.Root {...props} open={open} onOpenChange={setOpen}>
      <TouchToggleContext.Provider value={() => setOpen((value) => !value)}>
        {root}
      </TouchToggleContext.Provider>
    </TooltipPrimitive.Root>
  );
}

const TouchToggleContext = React.createContext<(() => void) | null>(null);

/**
 * Which way round the trigger's text runs, and who reports it.
 *
 * Read from the **trigger**, not from `useDirection()`, and that is a
 * correction `Toolbar` and `ToggleGroup` already carry. The Radix direction
 * comes from `LocaleProvider` and is therefore the whole panel's; the
 * catalogue's own LTR/RTL switch sets `dir` on the preview frame instead, and
 * the bubble portals out of that frame entirely. A component that asked the
 * provider would mirror correctly under `fa` and not at all under the switch a
 * person uses to check it.
 */
const DirectionContext = React.createContext<{
  rtl: boolean;
  observe: (rtl: boolean) => void;
}>({ rtl: false, observe: () => {} });

export const TooltipTrigger = React.forwardRef<
  React.ComponentRef<typeof TooltipPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Trigger>
>(function TooltipTrigger({ onClick, onPointerEnter, onFocus, ...props }, ref) {
  const toggle = React.useContext(TouchToggleContext);
  const { observe } = React.useContext(DirectionContext);
  const own = React.useRef<HTMLButtonElement | null>(null);
  const composed = React.useCallback(
    (node: HTMLButtonElement | null) => {
      own.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // Sampled on mount for the ordinary case, and again on the two gestures that
  // precede an opening, because the catalogue's switch flips `dir` on a frame
  // that is already mounted and re-renders rather than remounting. Both are
  // cheap and both land well inside the provider's 300 ms delay, so the bubble
  // is positioned once rather than positioned and corrected.
  const sample = React.useCallback(() => {
    const node = own.current;
    if (node) observe(getComputedStyle(node).direction === "rtl");
  }, [observe]);

  React.useEffect(sample, [sample]);

  return (
    <TooltipPrimitive.Trigger
      ref={composed}
      {...props}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        sample();
      }}
      onFocus={(event) => {
        onFocus?.(event);
        sample();
      }}
      onClick={(event) => {
        onClick?.(event);
        toggle?.();
      }}
    />
  );
});

export interface TooltipContentProps extends Omit<
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>,
  "side" | "title"
> {
  /**
   * Which edge of the trigger the bubble sits on, **logically**.
   *
   * Radix takes `"top" | "right" | "bottom" | "left"` and mirrors `align`
   * under `DirectionProvider` while leaving `side` alone — so a hint asked for
   * on the right stays on the right in Persian, which is the wrong edge of the
   * trigger and nothing fails. This takes the four CSS names and translates.
   */
  side?: LogicalSide;
  tone?: TooltipTone;
  /**
   * A first line in its own right, for a hint that needs a heading before its
   * sentence. Its presence is what switches the bubble to the wider layout.
   *
   * It takes the name the native `title` attribute has, which `Alert` also
   * does and for the same reason: the word is the right one, and what it
   * displaces is a browser tooltip drawn on top of this one — the thing
   * `Toolbar` was built to stop components reaching for.
   */
  title?: React.ReactNode;
  /** A glyph beside the title. Absent without one — it has nothing to sit by. */
  icon?: React.ReactNode;
}

export const TooltipContent = React.forwardRef<
  React.ComponentRef<typeof TooltipPrimitive.Content>,
  TooltipContentProps
>(function TooltipContent(
  {
    className,
    sideOffset = 6,
    collisionPadding = 8,
    side = "block-start",
    tone = "neutral",
    title,
    icon,
    children,
    ...props
  },
  ref,
) {
  const container = usePortalContainer();
  const { rtl } = React.useContext(DirectionContext);

  return (
    <TooltipPrimitive.Portal container={container}>
      <TooltipPrimitive.Content
        ref={ref}
        side={physicalSide(side, rtl)}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        className={cn(
          "z-overlay shadow-theme-lg hint-bubble-width rounded-control px-2.5 py-1.5 text-xs",
          // The floating surfaces' entrance, at the menus' speed.
          "surface-motion surface-motion-quick",
          TONE_SURFACE[tone],
          title && "px-3 py-2.5",
          className,
        )}
        {...props}
      >
        {title ? (
          <div className="space-y-1">
            <p className="flex items-center gap-2 font-medium">
              {icon}
              {title}
            </p>
            {/*
              No opacity on the body, and that is the one decision in this
              layout worth writing down. The source dimmed it with
              `text-background/80`, which reads at about 15:1 on the neutral
              fill and lands near 3.5 on `--color-on-danger` — under AA, on the
              tone whose whole job is to be taken seriously. The hierarchy is
              weight and the glyph instead, and nothing in the bubble is ever
              painted at partial opacity.
            */}
            <p className="text-pretty">{children}</p>
          </div>
        ) : (
          children
        )}
        <TooltipPrimitive.Arrow className={TONE_ARROW[tone]} />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
});
