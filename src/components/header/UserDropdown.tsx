"use client";
import { CircleUser, LogOut } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import React from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar } from "@/components/ui/avatar";
import { demoUser } from "@/config/demo-user";
import { useTheme } from "@/context/ThemeProvider";
import { localeNames, locales, showLocaleSwitcher, type Locale } from "@/i18n/config";
import { useSwitchLocale } from "@/i18n/useSwitchLocale";
import { useSession } from "@/lib/api/react/SessionProvider";
import { cn } from "@/lib/cn";
import { signOut } from "@/lib/api/react/session-refresh";

/** Whether colleagues find this operator here, where some part of the panel keeps that. */
export interface Presence {
  /** Said with the menu's own name, since the dot beside the picture is only drawn. */
  label: string;
  tone: "success" | "warning" | "neutral";
  /** The switch, at the top of the menu below `lg`: above it the header has one of its own. */
  menu: React.ReactNode;
}

const PRESENCE_DOT: Readonly<Record<Presence["tone"], string>> = {
  success: "bg-success",
  warning: "bg-warning",
  neutral: "bg-foreground-subtle",
};

/**
 * The account menu: who is signed in, how the panel looks and reads to them,
 * and the way out.
 *
 * The language and the theme are here as well as in the desktop header, because
 * on a phone this is the only place that has room for them. Each is a radio
 * group, so which one is on is announced and not only coloured.
 */
export default function UserDropdown({ presence }: { presence?: Presence }) {
  const t = useTranslations("header.userdropdown");
  const locale = useLocale() as Locale;
  const { switchLocale } = useSwitchLocale();
  const { theme, toggleTheme } = useTheme();
  const queryClient = useQueryClient();
  const { session } = useSession();

  /**
   * Who the menu is about: the signed-in operator. It named
   * `demoUser` whoever was signed in, because nothing mounted the session.
   *
   * `demoUser` is what it falls back to **only when there is no session at
   * all** — a panel with no backend configured, which is supported and
   * demoable rather than broken. A session with no display name shows its
   * email: the operator's own address is true, and a stranger's name is not.
   * A `Session` carries no picture, so the avatar draws initials.
   */
  const who = session
    ? {
        name: session.displayName || session.email,
        short: (session.displayName || session.email).split(/\s+/)[0] ?? "",
        email: session.email,
        avatar: null,
      }
    : {
        name: demoUser.fullName,
        short: demoUser.firstName,
        email: demoUser.email,
        avatar: demoUser.avatar,
      };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="focus-visible:outline-ring relative flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <Avatar name={who.name} src={who.avatar} size="medium" decorative />
          {presence && (
            <span
              aria-hidden="true"
              className={cn(
                "border-surface absolute end-1 bottom-1 size-3 rounded-full border-2 lg:hidden",
                PRESENCE_DOT[presence.tone],
              )}
            />
          )}
          <span className="sr-only">
            {t("user")} <bdi>{who.short}</bdi>
            {presence && <span className="lg:hidden"> {presence.label}</span>}
          </span>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent className="w-65 p-3">
        <DropdownMenuLabel className="px-3 py-0 tracking-normal normal-case">
          <span dir="auto" className="text-theme-sm text-foreground block font-medium">
            {who.name}
          </span>
          {/* The line keeps the menu's direction, so it starts where the name
              does; the address inside is a Latin run, isolated so a Persian
              menu cannot reorder its `@` and its dots. */}
          <span className="text-theme-xs text-foreground-subtle mt-0.5 block font-normal">
            <bdi dir="ltr">{who.email}</bdi>
          </span>
        </DropdownMenuLabel>

        {presence && (
          <div className="mt-3 lg:hidden">
            {presence.menu}
            <DropdownMenuSeparator />
          </div>
        )}

        <DropdownMenuItem asChild className="mt-3">
          <Link href="/account">
            <CircleUser className="size-5 shrink-0" aria-hidden="true" />
            {t("account")}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        {showLocaleSwitcher && locales.length > 1 && (
          <>
            <DropdownMenuLabel>{t("language")}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={locale}
              onValueChange={(next) => switchLocale(next as Locale)}
            >
              {locales.map((each) => (
                <DropdownMenuRadioItem key={each} value={each}>
                  {localeNames[each]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        )}

        <DropdownMenuLabel>{t("theme")}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={theme}
          onValueChange={(next) => next !== theme && toggleTheme()}
        >
          <DropdownMenuRadioItem value="light">{t("light")}</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">{t("dark")}</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>

        <DropdownMenuSeparator />

        {/* An action, not a link. It was `<Link href="/signin">`, and
            `proxy.ts` sends a signed-in visitor away from `/signin` — so it
            landed back on the dashboard with the session intact. */}
        <DropdownMenuItem onSelect={() => void signOut(queryClient)}>
          <LogOut className="size-5 shrink-0" aria-hidden="true" />
          {t("sign-out")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
