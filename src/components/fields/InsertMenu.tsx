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
export function InsertMenu({
  items,
  label,
  disabled,
  onInsert,
}: {
  items: readonly FieldInsertion[];
  label?: string;
  disabled?: boolean;
  onInsert: (text: string) => void;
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
      <DropdownMenuContent align="start" onCloseAutoFocus={(event) => event.preventDefault()}>
        {items.map((item) => (
          <DropdownMenuItem key={item.key} onSelect={() => onInsert(item.text)}>
            <bdi>{item.label}</bdi>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Text put in at the caret of an input or a textarea, with the caret left
 * after it.
 *
 * The selection is read when the item is chosen: a text field keeps its
 * selection while focus is in the menu, so what was selected is replaced, as
 * typing would replace it.
 */
export function useInsertAtCaret<T extends HTMLInputElement | HTMLTextAreaElement>(
  value: string,
  onChange: (next: string) => void,
) {
  const ref = React.useRef<T>(null);
  const caret = React.useRef<number | null>(null);

  React.useLayoutEffect(() => {
    const node = ref.current;
    if (caret.current === null || !node) return;
    node.focus();
    node.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  const insert = (text: string) => {
    const node = ref.current;
    const start = node?.selectionStart ?? value.length;
    const end = node?.selectionEnd ?? value.length;
    caret.current = start + text.length;
    onChange(value.slice(0, start) + text + value.slice(end));
  };

  return { ref, insert };
}
