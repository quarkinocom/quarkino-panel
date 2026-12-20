"use client";

import * as MenubarPrimitive from "@radix-ui/react-menubar";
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
  menubarTriggerClass,
} from "@/components/ui/menu-parts";
import { cn } from "@/lib/cn";

/**
 * A persistent bar of menus — the File/Edit/View arrangement an application
 * window carries, which is what a floating panel in this base will need.
 *
 * The bar is one tab stop. Left and right arrows move between the top-level
 * menus, and once one is open, moving along the bar opens the next rather than
 * closing and reopening. That "roving while open" behaviour is what separates a
 * menubar from a row of independent dropdowns, and it is the part nobody
 * reimplements correctly.
 *
 * Arrow direction follows `DirectionProvider`: in a right-to-left panel the
 * left arrow moves to the *next* menu, because next is leftward.
 */
export const Menubar = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.Root>
>(function Menubar({ className, ...props }, ref) {
  return (
    <MenubarPrimitive.Root
      ref={ref}
      {...props}
      className={cn(
        "border-border bg-surface rounded-panel flex items-center gap-1 border p-1",
        className,
      )}
    />
  );
});

export const MenubarMenu = MenubarPrimitive.Menu;
export const MenubarGroup = MenubarPrimitive.Group;
export const MenubarRadioGroup = MenubarPrimitive.RadioGroup;
export const MenubarSub = MenubarPrimitive.Sub;

export const MenubarTrigger = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.Trigger>
>(function MenubarTrigger({ className, ...props }, ref) {
  return (
    <MenubarPrimitive.Trigger ref={ref} {...props} className={cn(menubarTriggerClass, className)} />
  );
});

export const MenubarContent = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.Content>
>(function MenubarContent(
  { className, align = "start", sideOffset = 8, collisionPadding = 8, ...props },
  ref,
) {
  const container = usePortalContainer();
  return (
    <MenubarPrimitive.Portal container={container}>
      <MenubarPrimitive.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        {...props}
        className={cn(menuContentClass, className)}
      />
    </MenubarPrimitive.Portal>
  );
});

export const MenubarItem = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.Item> & {
    inset?: boolean;
    /**
     * `destructive` for a command that removes something. The three menus take
     * the same prop from the same class, because a row's *Delete* is reached by
     * right-click as often as by a kebab.
     */
    variant?: MenuItemVariant;
  }
>(function MenubarItem({ className, inset, variant = "default", ...props }, ref) {
  return (
    <MenubarPrimitive.Item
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

export const MenubarCheckboxItem = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.CheckboxItem>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.CheckboxItem>
>(function MenubarCheckboxItem({ className, children, ...props }, ref) {
  return (
    <MenubarPrimitive.CheckboxItem
      ref={ref}
      {...props}
      className={cn(menuItemClass, menuItemInsetClass, className)}
    >
      <MenubarPrimitive.ItemIndicator className={menuIndicatorClass}>
        <MenuCheck />
      </MenubarPrimitive.ItemIndicator>
      {children}
    </MenubarPrimitive.CheckboxItem>
  );
});

export const MenubarRadioItem = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.RadioItem>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.RadioItem>
>(function MenubarRadioItem({ className, children, ...props }, ref) {
  return (
    <MenubarPrimitive.RadioItem
      ref={ref}
      {...props}
      className={cn(menuItemClass, menuItemInsetClass, className)}
    >
      <MenubarPrimitive.ItemIndicator className={menuIndicatorClass}>
        <MenuDot />
      </MenubarPrimitive.ItemIndicator>
      {children}
    </MenubarPrimitive.RadioItem>
  );
});

export const MenubarLabel = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.Label>
>(function MenubarLabel({ className, ...props }, ref) {
  return <MenubarPrimitive.Label ref={ref} {...props} className={cn(menuLabelClass, className)} />;
});

export const MenubarSeparator = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.Separator>
>(function MenubarSeparator({ className, ...props }, ref) {
  return (
    <MenubarPrimitive.Separator
      ref={ref}
      {...props}
      className={cn(menuSeparatorClass, className)}
    />
  );
});

export const MenubarSubTrigger = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.SubTrigger>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.SubTrigger> & { inset?: boolean }
>(function MenubarSubTrigger({ className, inset, children, ...props }, ref) {
  return (
    <MenubarPrimitive.SubTrigger
      ref={ref}
      {...props}
      className={cn(menuItemClass, inset && menuItemInsetClass, className)}
    >
      {children}
      <SubmenuChevron />
    </MenubarPrimitive.SubTrigger>
  );
});

export const MenubarSubContent = React.forwardRef<
  React.ComponentRef<typeof MenubarPrimitive.SubContent>,
  React.ComponentPropsWithoutRef<typeof MenubarPrimitive.SubContent>
>(function MenubarSubContent({ className, sideOffset = 4, collisionPadding = 8, ...props }, ref) {
  const container = usePortalContainer();
  return (
    <MenubarPrimitive.Portal container={container}>
      <MenubarPrimitive.SubContent
        ref={ref}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        {...props}
        className={cn(menuContentClass, className)}
      />
    </MenubarPrimitive.Portal>
  );
});
