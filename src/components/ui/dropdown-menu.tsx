"use client";

import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import * as React from "react";

import { usePortalContainer } from "@/components/ui/portal-container";
import {
  MenuCheck,
  MenuDot,
  type MenuItemVariant,
  SubmenuChevron,
  menuContentClass,
  menuIndicatorClass,
  menuItemClass,
  menuItemDestructiveClass,
  menuItemInsetClass,
  menuLabelClass,
  menuLabelHeaderClass,
  menuSeparatorClass,
  menuShortcutClass,
} from "@/components/ui/menu-parts";
import { cn } from "@/lib/cn";

/**
 * A menu opened from a button — row actions, the user menu, a filter menu.
 *
 * Radix owns what the hand-rolled version never had: `role="menu"` semantics,
 * roving focus with arrow keys, typeahead, Home/End, Escape scoped to this
 * layer, focus returned to the trigger, and collision-aware positioning that
 * mirrors under `DirectionProvider`. We own every pixel.
 *
 * The previous shape took the trigger as a prop and positioned itself with a
 * hardcoded `absolute end-0 mt-2`, which could not flip at a viewport edge. It
 * also coupled to its trigger through a `.dropdown-toggle` class name that no
 * stylesheet defined — the open state lived in a class, so nothing could tell
 * from the markup whether a button opened a menu.
 */
export const DropdownMenu = DropdownMenuPrimitive.Root;
export const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
export const DropdownMenuGroup = DropdownMenuPrimitive.Group;
export const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup;
export const DropdownMenuSub = DropdownMenuPrimitive.Sub;

export const DropdownMenuContent = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>
>(function DropdownMenuContent(
  // `collisionPadding` defaults to 8 rather than Radix's 0: a menu that ends
  // exactly on the viewport edge reads as clipped, and the operator cannot tell
  // whether there is another item below the fold.
  { className, align = "end", sideOffset = 8, collisionPadding = 8, ...props },
  ref,
) {
  const container = usePortalContainer();
  return (
    <DropdownMenuPrimitive.Portal container={container}>
      <DropdownMenuPrimitive.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        {...props}
        className={cn(menuContentClass, className)}
      />
    </DropdownMenuPrimitive.Portal>
  );
});

export const DropdownMenuItem = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item> & {
    inset?: boolean;
    /**
     * `destructive` for a command that removes something. The three menus take
     * the same prop from the same class, because a row's *Delete* is reached by
     * right-click as often as by a kebab.
     */
    variant?: MenuItemVariant;
  }
>(function DropdownMenuItem({ className, inset, variant = "default", ...props }, ref) {
  return (
    <DropdownMenuPrimitive.Item
      ref={ref}
      {...props}
      className={cn(
        menuItemClass,
        inset && menuItemInsetClass,
        variant === "destructive" && menuItemDestructiveClass,
        className,
      )}
    />
  );
});

export const DropdownMenuCheckboxItem = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.CheckboxItem>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.CheckboxItem>
>(function DropdownMenuCheckboxItem({ className, children, ...props }, ref) {
  return (
    <DropdownMenuPrimitive.CheckboxItem
      ref={ref}
      {...props}
      className={cn(menuItemClass, menuItemInsetClass, className)}
    >
      <DropdownMenuPrimitive.ItemIndicator className={menuIndicatorClass}>
        <MenuCheck />
      </DropdownMenuPrimitive.ItemIndicator>
      {children}
    </DropdownMenuPrimitive.CheckboxItem>
  );
});

export const DropdownMenuRadioItem = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.RadioItem>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.RadioItem>
>(function DropdownMenuRadioItem({ className, children, ...props }, ref) {
  return (
    <DropdownMenuPrimitive.RadioItem
      ref={ref}
      {...props}
      className={cn(menuItemClass, menuItemInsetClass, className)}
    >
      <DropdownMenuPrimitive.ItemIndicator className={menuIndicatorClass}>
        <MenuDot />
      </DropdownMenuPrimitive.ItemIndicator>
      {children}
    </DropdownMenuPrimitive.RadioItem>
  );
});

export const DropdownMenuLabel = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Label> & {
    /**
     * `eyebrow` names a group of commands — *ACCOUNT* over three of them — and
     * is the default because that is what a menu label usually is.
     *
     * `header` is a block at the top of the menu: a person, a title, a count.
     * It exists because the eyebrow uppercases and letter-spaces, and doing
     * that to somebody's name is a decision about their name — one that is not
     * even available in Persian, whose script has no letter case.
     */
    appearance?: "eyebrow" | "header";
  }
>(function DropdownMenuLabel({ className, appearance = "eyebrow", ...props }, ref) {
  return (
    <DropdownMenuPrimitive.Label
      ref={ref}
      {...props}
      className={cn(appearance === "header" ? menuLabelHeaderClass : menuLabelClass, className)}
    />
  );
});

export const DropdownMenuSeparator = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Separator>
>(function DropdownMenuSeparator({ className, ...props }, ref) {
  return (
    <DropdownMenuPrimitive.Separator
      ref={ref}
      {...props}
      className={cn(menuSeparatorClass, className)}
    />
  );
});

export const DropdownMenuSubTrigger = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.SubTrigger>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.SubTrigger> & { inset?: boolean }
>(function DropdownMenuSubTrigger({ className, inset, children, ...props }, ref) {
  return (
    <DropdownMenuPrimitive.SubTrigger
      ref={ref}
      {...props}
      className={cn(menuItemClass, inset && menuItemInsetClass, className)}
    >
      {children}
      <SubmenuChevron />
    </DropdownMenuPrimitive.SubTrigger>
  );
});

export const DropdownMenuSubContent = React.forwardRef<
  React.ComponentRef<typeof DropdownMenuPrimitive.SubContent>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.SubContent>
>(function DropdownMenuSubContent(
  { className, sideOffset = 4, collisionPadding = 8, ...props },
  ref,
) {
  const container = usePortalContainer();
  return (
    <DropdownMenuPrimitive.Portal container={container}>
      <DropdownMenuPrimitive.SubContent
        ref={ref}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        {...props}
        className={cn(menuContentClass, className)}
      />
    </DropdownMenuPrimitive.Portal>
  );
});

/**
 * A keyboard hint. Decorative: the shortcut itself is bound elsewhere.
 *
 * `dir="ltr"` because a shortcut is a Latin identifier, not prose. Left to
 * inherit the page direction, the bidi algorithm reorders "⌘N" to "N⌘" in a
 * Persian panel — a wrong instruction rather than a wrong-looking one. The dir
 * attribute also brings `unicode-bidi: isolate` from the UA stylesheet, which
 * is what stops it leaking into the item's own text.
 */
export function DropdownMenuShortcut({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"span">) {
  return <span dir="ltr" {...props} className={cn(menuShortcutClass, className)} />;
}
