"use client";

import * as ContextMenuPrimitive from "@radix-ui/react-context-menu";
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
  menuSeparatorClass,
} from "@/components/ui/menu-parts";
import { cn } from "@/lib/cn";

/**
 * The same menu, opened by right-click on a region rather than by a button.
 *
 * It is not a DropdownMenu with a different trigger: it anchors to the pointer
 * rather than to an element, and it must also open from the keyboard —
 * Shift+F10 and the context-menu key — which Radix wires up and a hand-rolled
 * `onContextMenu` handler does not. That keyboard path is the whole reason
 * this is a primitive and not a one-off.
 *
 * Anything reachable only from here is unreachable on touch, so a context menu
 * must always duplicate commands that exist somewhere else too.
 */
export const ContextMenu = ContextMenuPrimitive.Root;
export const ContextMenuTrigger = ContextMenuPrimitive.Trigger;
export const ContextMenuGroup = ContextMenuPrimitive.Group;
export const ContextMenuRadioGroup = ContextMenuPrimitive.RadioGroup;
export const ContextMenuSub = ContextMenuPrimitive.Sub;

export const ContextMenuContent = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Content>
>(function ContextMenuContent({ className, collisionPadding = 8, ...props }, ref) {
  const container = usePortalContainer();
  return (
    <ContextMenuPrimitive.Portal container={container}>
      <ContextMenuPrimitive.Content
        ref={ref}
        collisionPadding={collisionPadding}
        {...props}
        className={cn(menuContentClass, className)}
      />
    </ContextMenuPrimitive.Portal>
  );
});

export const ContextMenuItem = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Item> & {
    inset?: boolean;
    /**
     * `destructive` for a command that removes something. The three menus take
     * the same prop from the same class, because a row's *Delete* is reached by
     * right-click as often as by a kebab.
     */
    variant?: MenuItemVariant;
  }
>(function ContextMenuItem({ className, inset, variant = "default", ...props }, ref) {
  return (
    <ContextMenuPrimitive.Item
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

export const ContextMenuCheckboxItem = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.CheckboxItem>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.CheckboxItem>
>(function ContextMenuCheckboxItem({ className, children, ...props }, ref) {
  return (
    <ContextMenuPrimitive.CheckboxItem
      ref={ref}
      {...props}
      className={cn(menuItemClass, menuItemInsetClass, className)}
    >
      <ContextMenuPrimitive.ItemIndicator className={menuIndicatorClass}>
        <MenuCheck />
      </ContextMenuPrimitive.ItemIndicator>
      {children}
    </ContextMenuPrimitive.CheckboxItem>
  );
});

export const ContextMenuRadioItem = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.RadioItem>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.RadioItem>
>(function ContextMenuRadioItem({ className, children, ...props }, ref) {
  return (
    <ContextMenuPrimitive.RadioItem
      ref={ref}
      {...props}
      className={cn(menuItemClass, menuItemInsetClass, className)}
    >
      <ContextMenuPrimitive.ItemIndicator className={menuIndicatorClass}>
        <MenuDot />
      </ContextMenuPrimitive.ItemIndicator>
      {children}
    </ContextMenuPrimitive.RadioItem>
  );
});

export const ContextMenuLabel = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Label>
>(function ContextMenuLabel({ className, ...props }, ref) {
  return (
    <ContextMenuPrimitive.Label ref={ref} {...props} className={cn(menuLabelClass, className)} />
  );
});

export const ContextMenuSeparator = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.Separator>
>(function ContextMenuSeparator({ className, ...props }, ref) {
  return (
    <ContextMenuPrimitive.Separator
      ref={ref}
      {...props}
      className={cn(menuSeparatorClass, className)}
    />
  );
});

export const ContextMenuSubTrigger = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.SubTrigger>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.SubTrigger> & { inset?: boolean }
>(function ContextMenuSubTrigger({ className, inset, children, ...props }, ref) {
  return (
    <ContextMenuPrimitive.SubTrigger
      ref={ref}
      {...props}
      className={cn(menuItemClass, inset && menuItemInsetClass, className)}
    >
      {children}
      <SubmenuChevron />
    </ContextMenuPrimitive.SubTrigger>
  );
});

export const ContextMenuSubContent = React.forwardRef<
  React.ComponentRef<typeof ContextMenuPrimitive.SubContent>,
  React.ComponentPropsWithoutRef<typeof ContextMenuPrimitive.SubContent>
>(function ContextMenuSubContent(
  { className, sideOffset = 4, collisionPadding = 8, ...props },
  ref,
) {
  const container = usePortalContainer();
  return (
    <ContextMenuPrimitive.Portal container={container}>
      <ContextMenuPrimitive.SubContent
        ref={ref}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        {...props}
        className={cn(menuContentClass, className)}
      />
    </ContextMenuPrimitive.Portal>
  );
});
