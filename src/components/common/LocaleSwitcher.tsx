"use client";

import { useLocale } from "next-intl";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  localeNames,
  locales,
  localeShortNames,
  showLocaleSwitcher,
  type Locale,
} from "@/i18n/config";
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

  // Two languages: the button names the one it switches to, as the design
  // draws it, and one press switches. A list is for a fork with more.
  if (locales.length === 2) {
    const other = locales.find((locale) => locale !== active)!;
    return (
      <button
        type="button"
        lang={other}
        aria-label={localeNames[other]}
        disabled={pending}
        onClick={() => switchLocale(other)}
        className="text-foreground-muted hover:bg-surface-raised focus-visible:outline-ring rounded-control flex h-11 min-w-11 items-center justify-center px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
      >
        {localeShortNames[other]}
      </button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={localeNames[active]}
          disabled={pending}
          className="text-foreground-muted hover:bg-surface-raised focus-visible:outline-ring rounded-control flex h-11 items-center justify-center px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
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
