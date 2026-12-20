"use client";

import * as CollapsiblePrimitive from "@radix-ui/react-collapsible";
import * as React from "react";

import { DisclosureMarker, type DisclosureAxis } from "@/components/ui/disclosure-parts";
import { cn } from "@/lib/cn";

/**
 * One section that opens and closes. The Accordion without the group.
 *
 * Reach for it when there is exactly one thing to reveal — a sidebar submenu,
 * an advanced-options block, a stack trace under an error. When there are
 * several and only one should be open at a time, that is `Accordion`.
 *
 * The reason to use it rather than `{open && <div/>}` is the pair of
 * attributes: the trigger gets `aria-expanded` and `aria-controls`, so the
 * control announces whether it is open. A hand-rolled toggle almost never
 * does — the sidebar's did not.
 */
export const Collapsible = React.forwardRef<
  React.ComponentRef<typeof CollapsiblePrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.Root>
>(function Collapsible({ open, defaultOpen = false, onOpenChange, ...props }, ref) {
  // Mirrored here, because Radix keeps it to itself and two parts need it: a
  // trigger that swaps its label and a panel kept mounted, which has to be
  // made inert while closed. Controlled, the caller's value wins.
  const [uncontrolled, setUncontrolled] = React.useState(defaultOpen);
  const isOpen = open ?? uncontrolled;
  return (
    <CollapsibleOpenContext.Provider value={isOpen}>
      <CollapsiblePrimitive.Root
        ref={ref}
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={(next) => {
          setUncontrolled(next);
          onOpenChange?.(next);
        }}
        {...props}
      />
    </CollapsibleOpenContext.Provider>
  );
});

const CollapsibleOpenContext = React.createContext(false);

/**
 * How much of the trigger this component draws.
 *
 * `bare` is the primitive as it was — a button with no opinion, which is right
 * where the trigger is a word inside a sentence or something the caller has
 * already designed.
 *
 * `row` is the shape every real call site turned out to want: the whole header
 * is the control, the label sits at the start, whatever the caller puts after
 * it sits at the end, and the marker is last. Five hand-written versions of it
 * were read before it was added, and two of them had no focus style at all.
 */
export type CollapsibleTriggerAppearance = "bare" | "row";

export const CollapsibleTrigger = React.forwardRef<
  React.ComponentRef<typeof CollapsiblePrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.Trigger> & {
    appearance?: CollapsibleTriggerAppearance;
    /**
     * The disclosure marker, or `"none"` where the caller draws its own.
     *
     * Defaults to `"block"` under `appearance="row"` and to `"none"` under
     * `bare`, so nothing that exists today gains a glyph it did not ask for.
     */
    marker?: DisclosureAxis | "none";
    /**
     * What the trigger says while open, where the closed label no longer
     * fits — *Show more* / *Show less*. The state itself is still
     * announced by `aria-expanded`; this only keeps the words true.
     */
    openLabel?: React.ReactNode;
  }
>(function CollapsibleTrigger(
  { appearance = "bare", marker, openLabel, className, children, ...props },
  ref,
) {
  const axis = marker ?? (appearance === "row" ? "block" : "none");
  const isOpen = React.useContext(CollapsibleOpenContext);

  return (
    <CollapsiblePrimitive.Trigger
      ref={ref}
      {...props}
      className={cn(
        appearance === "row" && [
          "flex w-full items-center justify-between gap-3 text-start",
          "text-theme-sm text-foreground font-medium transition-colors",
          "hover:text-primary-strong",
          "disabled:cursor-not-allowed disabled:opacity-50",
        ],
        // On both appearances, not only on `row`: the bare primitive shipped
        // with no focus treatment either, and a trigger an operator cannot see
        // themselves land on is the defect this repo keeps finding.
        "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
        // A `bare` trigger is whatever element Radix renders, and a button is
        // not a flex container: asked for a marker, it put the glyph on a
        // second line under the label. Any trigger that draws one lays it out.
        axis !== "none" && appearance === "bare" && "inline-flex items-center gap-2",
        className,
      )}
    >
      {isOpen && openLabel !== undefined ? openLabel : children}
      {axis !== "none" && <DisclosureMarker axis={axis} className="text-foreground-subtle" />}
    </CollapsiblePrimitive.Trigger>
  );
});

export const CollapsibleContent = React.forwardRef<
  React.ComponentRef<typeof CollapsiblePrimitive.Content>,
  Omit<React.ComponentPropsWithoutRef<typeof CollapsiblePrimitive.Content>, "forceMount"> & {
    /**
     * Keep the content — and whatever was typed into it — while closed.
     *
     * Radix unmounts a closed panel, so a half-filled field inside an
     * *Advanced* section was gone the moment it was folded. Kept, the closed
     * panel is `inert` and invisible at no height: out of the tab order and
     * the accessibility tree, and still holding its state. Opt-in, because
     * most panels hold nothing, and a mounted panel is work the page does
     * whether it is open or not.
     */
    keepMounted?: boolean;
  }
>(function CollapsibleContent({ className, keepMounted = false, ...props }, ref) {
  const isOpen = React.useContext(CollapsibleOpenContext);
  const kept = keepMounted && !isOpen;
  // Whether this panel has ever been open. Until it has, there is no close for
  // the animation to end, so the closed rest state has to be stated outright;
  // after it, it must not be — Radix measures the panel's height at the moment
  // it closes, and a static `h-0` there measured 0 and folded nothing.
  // Set during render, the one derived-state form this repo's lint allows.
  const [opened, setOpened] = React.useState(isOpen);
  if (isOpen && !opened) setOpened(true);
  return (
    <CollapsiblePrimitive.Content
      ref={ref}
      forceMount={keepMounted ? true : undefined}
      inert={kept || undefined}
      {...props}
      className={cn(
        "overflow-hidden",
        // Radix measures the panel and publishes the height, which is what
        // makes this animatable at all — CSS cannot transition to `auto`. The
        // previous hand-rolled version measured `scrollHeight` itself and
        // stored it in state from an effect.
        "[--collapse-height:var(--radix-collapsible-content-height)]",
        "data-[state=open]:animate-collapse-open",
        keepMounted
          ? "data-[state=closed]:animate-collapse-close-kept"
          : "data-[state=closed]:animate-collapse-close",
        kept && !opened && "invisible h-0",
        className,
      )}
    />
  );
});
