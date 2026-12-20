"use client";

import { LanguagesIcon, MenuIcon, SunMoonIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import * as React from "react";

import { CommandPaletteProvider, type PaletteSearch } from "@/components/ui/command-palette";
import { navSections } from "@/config/navigation";
import { useTheme } from "@/context/ThemeProvider";
import { useSidebar } from "@/context/SidebarProvider";
import { localeNames, locales, showLocaleSwitcher, type Locale } from "@/i18n/config";
import { useSwitchLocale } from "@/i18n/useSwitchLocale";
import type { Session } from "@/lib/api/session/capabilities";
import { useNavigation } from "@/lib/navigation/NavigationProvider";
import { navLabel, navSectionTitle } from "@/lib/navigation/registry";
import { navigationItems } from "@/lib/palette/navigation";
import type { PaletteItem } from "@/lib/palette/types";

/**
 * The panel's palette: the navigation tree, plus the actions the base itself
 * owns.
 *
 * Deliberately thin. Everything product-specific — the resource search, the
 * actions a fork's operators actually perform — is passed in, because an action
 * named here would be product vocabulary in the base. What the base can honestly
 * offer is what the base itself does: move between its own screens, switch its
 * theme, change its language, collapse its sidebar.
 */
export function PanelCommandPalette({
  children,
  search,
  session,
  extraItems = [],
}: {
  children: React.ReactNode;
  /** A fork with a search endpoint passes one. A fork without one passes nothing. */
  search?: PaletteSearch;
  session?: Session | null;
  /** A fork's own actions and destinations, already translated by the fork. */
  extraItems?: readonly PaletteItem[];
}) {
  const t = useTranslations("nav");
  const tPalette = useTranslations("palette");
  const tTheme = useTranslations("common.theme");
  const tHeader = useTranslations("appheader");
  const locale = useLocale() as Locale;
  const { switchLocale } = useSwitchLocale();
  const { toggleTheme } = useTheme();
  const { toggleSidebar } = useSidebar();

  const sections = useNavigation(navSections);

  const items = React.useMemo(() => {
    const destinations = navigationItems(
      sections,
      (entry) => navLabel(entry, t),
      (section) => navSectionTitle(section, t),
    );

    const group = tPalette("group-actions");
    const actions: PaletteItem[] = [
      {
        id: "action:theme",
        kind: "action",
        label: tTheme("toggle"),
        group,
        run: toggleTheme,
        keywords: ["dark", "light", "theme"],
        icon: <SunMoonIcon />,
      },
      {
        id: "action:sidebar",
        kind: "action",
        label: tHeader("toggle-sidebar"),
        group,
        run: toggleSidebar,
        // The header's own glyph for this control, and a symmetric one: a
        // panel-on-the-left icon would point the wrong way in Persian.
        icon: <MenuIcon />,
      },
      // One row per other locale, named in that locale — an operator looking
      // for Persian is looking for the word فارسی, not for "Persian".
      ...(showLocaleSwitcher && locales.length > 1
        ? locales
            .filter((other) => other !== locale)
            .map((other): PaletteItem => ({
              id: `action:locale:${other}`,
              kind: "action",
              label: localeNames[other],
              group,
              run: () => switchLocale(other),
              icon: <LanguagesIcon />,
            }))
        : []),
    ];

    return [...destinations, ...actions, ...extraItems];
  }, [
    sections,
    t,
    tPalette,
    tTheme,
    tHeader,
    locale,
    switchLocale,
    toggleTheme,
    toggleSidebar,
    extraItems,
  ]);

  return (
    <CommandPaletteProvider items={items} search={search} session={session}>
      {children}
    </CommandPaletteProvider>
  );
}
