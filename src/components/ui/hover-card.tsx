"use client";

import * as HoverCardPrimitive from "@radix-ui/react-hover-card";
import * as React from "react";

import { usePortalContainer } from "@/components/ui/portal-container";
import { LAYER_SURFACE } from "@/components/ui/layer-surface";
import { cn } from "@/lib/cn";

/**
 * A preview that appears on hover. Unlike Tooltip it may contain interactive
 * content — and unlike Tooltip it is **not** reachable by keyboard, so anything
 * it shows must also be available some other way.
 */
export const HoverCard = HoverCardPrimitive.Root;
export const HoverCardTrigger = HoverCardPrimitive.Trigger;

export const HoverCardContent = React.forwardRef<
  React.ComponentRef<typeof HoverCardPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof HoverCardPrimitive.Content>
>(function HoverCardContent({ className, align = "center", sideOffset = 8, ...props }, ref) {
  const container = usePortalContainer();
  return (
    <HoverCardPrimitive.Portal container={container}>
      <HoverCardPrimitive.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        className={cn(
          LAYER_SURFACE,
          // Its own: a fixed width and real padding, because this one holds a
          // paragraph and a picture rather than a list of rows.
          "w-72 p-4",
          // A rounded box that does not clip its children is a rounded box in
          // name only: the moment a caller drops the padding to run an image
          // to the edge — which is what the block this was ported against
          // does — the image squares off all four corners the card just drew.
          // The cap comes with it rather than after it: `overflow-hidden`
          // alone turns content taller than the screen from something that
          // visibly spills into something silently cut, and this is the same
          // ceiling every menu in this repo already stops at.
          "max-h-(--radix-hover-card-content-available-height) overflow-x-hidden overflow-y-auto",
          className,
        )}
        {...props}
      />
    </HoverCardPrimitive.Portal>
  );
});
