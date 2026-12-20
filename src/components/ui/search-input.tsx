"use client";

import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input, type InputProps } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { useIsMac } from "@/hooks/useChord";
import { chordMatches, resolveChord } from "@/lib/chords";

export interface SearchInputProps extends Omit<
  InputProps,
  "type" | "start" | "end" | "value" | "defaultValue" | "onChange"
> {
  /** What is in the box. Controlled: the caller decides when it becomes a query. */
  value: string;
  onValueChange: (value: string) => void;
  /**
   * Search now. Called on Enter, and on clearing, which is a deliberate act
   * rather than a keystroke on the way to one. A caller that debounces flushes
   * here, so an operator who knows what they typed need not wait for the timer.
   */
  onSearch?: (value: string) => void;
  /** A search is in flight. The glyph becomes a spinner after the 200ms threshold. */
  loading?: boolean;
  /**
   * A key that puts the caret in this field from anywhere on the page, written
   * the way `resolveChord` reads one: `/`, or `Mod+K`. Bound, drawn while the
   * box is empty, and declared through `aria-keyshortcuts` — a shortcut the
   * field announced and did not answer would be a promise it broke.
   */
  shortcut?: string;
}

/**
 * The search box every list screen has, and the one field an operator uses
 * most.
 *
 * Built on `Input`'s adornment slots rather than a fifth hand-written wrapper
 *: the magnifier at the start, and at the end either the way out — a
 * clear button — or, while there is nothing to clear, the key that gets here.
 *
 * **The clear button is a tab stop**, and Escape does the same thing. A
 * control only a keyboard shortcut reaches is a control a screen-reader user
 * has to be told about; a button with a name is found by walking the page.
 * It exists only while there is text, so an empty box costs no extra stop, and
 * it takes the 44px floor on a coarse pointer like every `Button`.
 *
 * **Escape clears only when there is something to clear.** In an empty box it
 * is left alone, so the dialog or sheet the field sits in still closes on it.
 *
 * Named by its label, never by the placeholder: inside a `FormField` the label
 * reaches it through context, and standing alone it needs an `aria-label`. A
 * placeholder disappears the moment somebody types, which is exactly when a
 * screen reader returning to the field needs to know what it is.
 */
export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  function SearchInput(
    { value, onValueChange, onSearch, loading = false, shortcut, onKeyDown, ...props },
    forwarded,
  ) {
    const t = useTranslations("search-input");
    const mac = useIsMac();
    const inner = React.useRef<HTMLInputElement | null>(null);
    const setRef = (node: HTMLInputElement | null) => {
      inner.current = node;
      if (typeof forwarded === "function") forwarded(node);
      else if (forwarded) forwarded.current = node;
    };
    const spinning = useDelayedFlag(loading);
    const chord = shortcut ? resolveChord(shortcut, mac) : null;

    React.useEffect(() => {
      if (!shortcut) return;
      const onDocumentKey = (event: KeyboardEvent) => {
        if (event.defaultPrevented || !chordMatches(event, shortcut, mac)) return;
        // A bare key is a character somebody may be typing into another
        // field; a chord with a modifier is not.
        const target = event.target as HTMLElement | null;
        const typing =
          target !== null &&
          (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
        if (typing && !/(Mod|Control|Alt)\+/.test(shortcut)) return;
        event.preventDefault();
        inner.current?.focus();
        inner.current?.select();
      };
      document.addEventListener("keydown", onDocumentKey);
      return () => document.removeEventListener("keydown", onDocumentKey);
    }, [shortcut, mac]);

    const clear = () => {
      onValueChange("");
      onSearch?.("");
      inner.current?.focus();
    };

    return (
      <Input
        ref={setRef}
        type="search"
        // No autocomplete list of the browser's own over the one a caller may draw.
        autoComplete="off"
        enterKeyHint="search"
        aria-keyshortcuts={chord?.keyshortcuts}
        {...props}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented) return;
          if (event.key === "Enter") {
            // Search now, and not the form around it: a search box inside a
            // form is not that form's submit button.
            if (onSearch) {
              event.preventDefault();
              onSearch(value);
            }
          } else if (event.key === "Escape" && value !== "") {
            event.preventDefault();
            event.stopPropagation();
            clear();
          }
        }}
        start={{ icon: spinning ? <Spinner size="sm" /> : <Search aria-hidden="true" /> }}
        end={
          // Absent rather than disabled when the value cannot be changed:
          // a clear button on a read-only box is an offer the box refuses.
          value !== "" && !props.readOnly
            ? {
                action: (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("clear")}
                    disabled={props.disabled}
                    onClick={clear}
                  >
                    <X aria-hidden="true" className="size-4" />
                  </Button>
                ),
              }
            : chord
              ? { icon: <Kbd size="sm">{chord.printed}</Kbd> }
              : undefined
        }
      />
    );
  },
);
