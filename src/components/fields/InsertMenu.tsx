"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { FieldInsertion } from "./options";

/**
 * A menu of fixed pieces of text, put in where the caret was.
 *
 * For anything a person would otherwise type from memory and could get wrong:
 * a template's placeholders above all, where `{{customerName}}` spelt
 * `{{customer_name}}` is a refusal on save or a blank in somebody's inbox.
 *
 * Focus goes back to the field, not to this button: the operator was writing,
 * and the next keystroke belongs after what was just put in.
 */
export default function InsertMenu({
  items,
  label,
  disabled,
  onInsert,
  onClose,
}: {
  items: readonly FieldInsertion[];
  label?: string;
  disabled?: boolean;
  onInsert: (text: string) => void;
  /** Called once the menu has closed, in place of focusing its button. */
  onClose?: () => void;
}) {
  const t = useTranslations("forms");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          startIcon={<Plus aria-hidden="true" />}
        >
          {label ?? t("insert")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClose?.();
        }}
      >
        {items.map((item) => (
          <InsertItem key={item.key} item={item} onSelect={() => onInsert(item.text)} />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One piece of text, called by its label; its description is read after it. */
function InsertItem({ item, onSelect }: { item: FieldInsertion; onSelect: () => void }) {
  const id = React.useId();
  // Named by the label alone, or the example would be read as part of the name.
  return (
    <DropdownMenuItem
      onSelect={onSelect}
      {...(item.description
        ? { "aria-labelledby": `${id}-label`, "aria-describedby": `${id}-about` }
        : {})}
    >
      <span className="flex min-w-0 flex-col">
        <bdi id={`${id}-label`}>{item.label}</bdi>
        {item.description && (
          <span id={`${id}-about`} dir="auto" className="text-theme-xs text-foreground-subtle">
            {item.description}
          </span>
        )}
      </span>
    </DropdownMenuItem>
  );
}
