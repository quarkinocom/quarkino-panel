"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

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
          <DropdownMenuItem key={item.key} onSelect={() => onInsert(item.text)}>
            <bdi>{item.label}</bdi>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
