"use client";

import { ArrowUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { sortDirectionFor, withSort, type ListQuery } from "@/lib/api/list-query";
import { cn } from "@/lib/cn";

/** One way the list can be ordered: the field it sends, and what it is called. */
export interface ListSortField {
  field: string;
  /** Already translated. */
  label: string;
}

export interface ListSortProps {
  /** Only what the list's endpoint accepts: a control that cannot work is not offered. */
  fields: readonly ListSortField[];
  query: ListQuery;
  onQueryChange: (query: ListQuery) => void;
  disabled?: boolean;
  /**
   * `button` sits in a toolbar; `line` is the small "↓ newest" a phone draws
   * above its cards, where a full-width select took a row of its own.
   */
  look?: "button" | "line";
  className?: string;
}

const NONE = "";

/**
 * How the list is ordered, said in words and changed from one menu.
 *
 * A table's headers already sort it, but only for the column under the
 * pointer, and they are not there at all on a phone. This names the order in
 * force — "Default order" when the list's own — and offers every other one.
 */
export function ListSort({
  fields,
  query,
  onQueryChange,
  disabled,
  look = "button",
  className,
}: ListSortProps) {
  const t = useTranslations("tables.data");
  if (fields.length === 0) return null;

  const current = fields.find(({ field }) => sortDirectionFor(query, field));
  const direction = current && sortDirectionFor(query, current.field);
  const value = current ? `${current.field}:${direction}` : NONE;
  const said = current
    ? t(direction === "desc" ? "sort-option-desc" : "sort-option-asc", { column: current.label })
    : t("sort-none");

  const choose = (chosen: string) => {
    if (chosen === value) return;
    if (chosen === NONE) {
      if (current) onQueryChange(withSort(query, current.field, undefined));
      return;
    }
    const split = chosen.lastIndexOf(":");
    onQueryChange(
      withSort(query, chosen.slice(0, split), chosen.slice(split + 1) === "desc" ? "desc" : "asc"),
    );
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant={look === "line" ? "ghost" : "outline"}
          disabled={disabled}
          // The order in force is the button's text, so its name says both
          // what it does and where the list stands.
          aria-label={`${t("sort-by")}: ${said}`}
          className={cn(
            look === "line" && "text-theme-xs text-foreground-muted h-8 self-start px-1",
            className,
          )}
        >
          <ArrowUpDown aria-hidden className="size-3.5 shrink-0" />
          <span className="max-w-56 truncate">{said}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuRadioGroup value={value} onValueChange={choose}>
          <DropdownMenuRadioItem value={NONE}>{t("sort-none")}</DropdownMenuRadioItem>
          {fields.map(({ field, label }) => (
            <React.Fragment key={field}>
              <DropdownMenuRadioItem value={`${field}:asc`}>
                {t("sort-option-asc", { column: label })}
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value={`${field}:desc`}>
                {t("sort-option-desc", { column: label })}
              </DropdownMenuRadioItem>
            </React.Fragment>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
