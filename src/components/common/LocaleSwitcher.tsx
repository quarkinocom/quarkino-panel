"use client";

import { useLocale } from "next-intl";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { localeNames, locales, showLocaleSwitcher, type Locale } from "@/i18n/config";
import { useSwitchLocale } from "@/i18n/useSwitchLocale";

/**
 * Switches locale without leaving the current screen.
 *
 * `router.refresh()` re-renders the server tree in the new locale, so the route
 * and any client state survive — switching language on a filtered list must not
 * throw the operator back to where they started. A switch that fails leaves
 * the page as it was and says so; `useSwitchLocale` has the measurements.
 *
 * Renders nothing when a fork has only one active locale.
 */
export default function LocaleSwitcher() {
  const active = useLocale() as Locale;
  const { switchLocale, pending } = useSwitchLocale();

  if (!showLocaleSwitcher || locales.length < 2) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={localeNames[active]}
          disabled={pending}
          /* A control, so a control's corner. This carried a written reason
             for the capsule until the census was pointed at the pills it had
             exempted: the argument was "it sits in the header's row of `h-11`
             circles", and the circles were themselves the defect — every
             button `AppHeader` draws itself was already `rounded-control`, so
             one row was speaking two languages. */
          className="border-border bg-surface text-foreground-muted hover:text-foreground rounded-control flex h-11 items-center justify-center border px-3 text-sm transition-colors disabled:opacity-50"
        >
          {localeNames[active]}
        </button>
      </DropdownMenuTrigger>
      {/* A radio group, not a list of commands: exactly one locale is active,
          and announcing that through aria-checked beats the previous
          slightly-darker text, which signalled the current choice by colour
          alone. */}
      <DropdownMenuContent className="w-40">
        <DropdownMenuRadioGroup
          value={active}
          onValueChange={(value) => switchLocale(value as Locale)}
        >
          {locales.map((locale) => (
            <DropdownMenuRadioItem key={locale} value={locale}>
              {localeNames[locale]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
