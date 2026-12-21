"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetBody, SheetContent, SheetFooter } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";

export interface ActionSheetItem {
  id: string;
  /** Already translated. Use the verb. */
  label: string;
  icon?: React.ReactNode;
  tone?: "default" | "danger";
}

export interface ActionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What the actions act on: the record, in its own words. */
  title: string;
  items: readonly ActionSheetItem[];
  onSelect: (id: string) => void;
  /** Where focus goes when it closes. See `ConfirmDialog`'s prop of the name. */
  onCloseAutoFocus?: (event: Event) => void;
}

/**
 * A menu on a phone: a sheet from the bottom that says what it acts on, lists
 * the actions at a thumb's size and ends in Cancel.
 *
 * Plain buttons in a dialog and not a `menu`: there is no arrow-key model to
 * promise on a surface reached by touch, and Tab already walks a short list.
 */
export function ActionSheet({
  open,
  onOpenChange,
  title,
  items,
  onSelect,
  onCloseAutoFocus,
}: ActionSheetProps) {
  const t = useTranslations("cells");
  const tCommon = useTranslations("common.actions");
  const destructive = items.findIndex((item) => item.tone === "danger");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        title={title}
        closeLabel={tCommon("close")}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <SheetBody scroll className="px-2 py-2">
          <ul className="flex flex-col">
            {items.map((item, index) => (
              <li
                key={item.id}
                className={cn(
                  index === destructive && index > 0 && "border-border-strong mt-1 border-t pt-1",
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onSelect(item.id);
                  }}
                  className={cn(
                    "text-theme-sm rounded-control flex min-h-12 w-full items-center gap-3 px-3 py-2 text-start font-medium",
                    "hover:bg-surface-raised focus-visible:outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2",
                    item.tone === "danger" ? "text-danger-strong" : "text-foreground",
                  )}
                >
                  {item.icon && (
                    <span aria-hidden="true" className="flex shrink-0 items-center">
                      {item.icon}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">{item.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </SheetBody>
        <SheetFooter layout="fill">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
