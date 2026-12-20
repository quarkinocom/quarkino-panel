"use client";

import * as AccordionPrimitive from "@radix-ui/react-accordion";
import * as React from "react";

import { DisclosureMarker, type DisclosureKind } from "@/components/ui/disclosure-parts";
import { cn } from "@/lib/cn";

/**
 * Sections that open one at a time (`type="single"`) or independently
 * (`type="multiple"`).
 *
 * Radix owns what makes it a disclosure rather than a div that hides things:
 * the trigger is a real button carrying `aria-expanded` and `aria-controls`,
 * the panel is a `region` labelled by its trigger, and arrow keys move between
 * headers. The header level is `h3` by default and overridable, because an
 * accordion dropped into a page whose headings run h1–h2 must not restart the
 * outline at h3 by accident.
 *
 * Use it to make a long page scannable. Do not use it to hide something the
 * operator needs in order to decide — a collapsed section is a section most
 * people never open.
 */
/**
 * Whether an item is a rule across the page or a box on it.
 *
 * `flush` is what has always shipped and stays the default: one hairline under
 * each item, nothing around it. It is right for sections of a document, where
 * a border per section would be four boxes competing with the page's own.
 *
 * `card` gives each item a border, collapses the borders between neighbours to
 * a single hairline and rounds the ends of the stack. It is right where the
 * items are peers rather than parts — a settings group, a list of records —
 * and it is what two of the four source blocks built by hand.
 *
 * **It is one prop on the root rather than one per part**, because drawing it
 * takes agreement between four elements: the root collapses the borders, the
 * item carries one and rounds its end of the stack, and the trigger and the
 * panel inset their content because a box needs padding where a rule does not.
 * A prop on the item alone is half-appliable and the visible result is a double
 * border; a prop on the root alone cannot reach the item's radius. `FormField`
 * owns its association through context for exactly this reason — it makes the
 * correct thing automatic and the incorrect thing impossible.
 */
export type AccordionAppearance = "flush" | "card";

const AppearanceContext = React.createContext<AccordionAppearance>("flush");

export const Accordion = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Root> & {
    appearance?: AccordionAppearance;
  }
>(function Accordion({ appearance = "flush", className, ...props }, ref) {
  return (
    <AppearanceContext.Provider value={appearance}>
      <AccordionPrimitive.Root
        ref={ref}
        {...props}
        className={cn(
          // One hairline between neighbours rather than two: each item carries
          // a full border and the stack pulls them onto each other.
          appearance === "card" && "-space-y-px",
          className,
        )}
      />
    </AppearanceContext.Provider>
  );
});

export const AccordionItem = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Item>
>(function AccordionItem({ className, ...props }, ref) {
  const appearance = React.useContext(AppearanceContext);
  return (
    <AccordionPrimitive.Item
      ref={ref}
      {...props}
      className={cn(
        "border-border-strong",
        appearance === "card"
          ? "bg-surface first:rounded-t-control last:rounded-b-control border"
          : "border-b last:border-b-0",
        className,
      )}
    />
  );
});

export const AccordionTrigger = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Trigger> & {
    /** The heading element wrapping the trigger. Defaults to `h3`. */
    as?: "h2" | "h3" | "h4" | "h5" | "h6";
    /**
     * Which marker, or none where the caller draws its own.
     *
     * `"none"` exists because two of the source blocks reached for
     * `**:data-[slot=accordion-trigger-icon]:hidden` — hiding a glyph the
     * component insisted on is the component's failure, not the caller's.
     */
    marker?: DisclosureKind | "none";
  }
>(function AccordionTrigger({ className, children, as = "h3", marker = "chevron", ...props }, ref) {
  const appearance = React.useContext(AppearanceContext);
  return (
    <AccordionPrimitive.Header asChild>
      {React.createElement(
        as,
        { className: "flex" },
        <AccordionPrimitive.Trigger
          ref={ref}
          {...props}
          className={cn(
            "flex flex-1 items-center justify-between gap-3 py-4 text-start",
            // A box insets its content; a rule does not.
            appearance === "card" && "px-4",
            "text-theme-sm text-foreground font-medium transition-colors",
            "hover:text-primary-strong focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
            "disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
        >
          {children}
          {marker !== "none" && (
            <DisclosureMarker
              {...(marker === "plus" ? { kind: "plus" as const } : {})}
              className="text-foreground-subtle"
            />
          )}
        </AccordionPrimitive.Trigger>,
      )}
    </AccordionPrimitive.Header>
  );
});

export const AccordionContent = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Content>
>(function AccordionContent({ className, children, ...props }, ref) {
  const appearance = React.useContext(AppearanceContext);
  return (
    <AccordionPrimitive.Content
      ref={ref}
      {...props}
      className={cn(
        "text-theme-sm text-foreground-muted overflow-hidden",
        // The shared keyframes read --collapse-height; each primitive points it
        // at whichever variable Radix publishes for it.
        "[--collapse-height:var(--radix-accordion-content-height)]",
        "data-[state=open]:animate-collapse-open data-[state=closed]:animate-collapse-close",
      )}
    >
      <div className={cn("pb-4", appearance === "card" && "px-4", className)}>{children}</div>
    </AccordionPrimitive.Content>
  );
});
