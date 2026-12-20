"use client";
import { ChevronDown, CircleUser, Info, LogOut, Settings } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import React from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar } from "@/components/ui/avatar";
import { demoUser } from "@/config/demo-user";
import { useSession } from "@/lib/api/react/SessionProvider";
import { signOut } from "@/lib/api/react/session-refresh";

/**
 * The account menu.
 *
 * Three things changed when this moved onto the menu primitive. The `ul`/`li`
 * wrapper is gone — a `role="menu"` whose children are list items announces a
 * list inside a menu. The icons now inherit `currentColor` instead of carrying
 * their own `group-hover:fill-*`, so they follow the highlight when it arrives
 * by arrow key and not only by pointer. And sign-out is a menu item rather than
 * a bare link sitting inside the surface, which arrow keys skipped entirely.
 */
export default function UserDropdown() {
  const t = useTranslations("header.userdropdown");
  const [open, setOpen] = React.useState(false);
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

  const itemIcon = "size-6 shrink-0";

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="text-foreground-muted hover:text-foreground flex items-center transition-colors"
        >
          <Avatar name={who.name} src={who.avatar} size="medium" decorative className="me-3" />
          <span className="sr-only">{t("user")} </span>
          <span dir="auto" className="text-theme-sm me-1 block font-medium">
            {who.short}
          </span>

          <ChevronDown
            aria-hidden="true"
            className={`size-5 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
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

        <DropdownMenuSeparator className="mt-4" />

        <DropdownMenuItem asChild>
          <Link href="/profile">
            <CircleUser className={itemIcon} aria-hidden="true" />
            {t("edit-profile")}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <Link href="/profile">
            <Settings className={itemIcon} aria-hidden="true" />
            {t("account-settings")}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuItem asChild>
          <Link href="/profile">
            <Info className={itemIcon} aria-hidden="true" />
            {t("support")}
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        {/* An action, not a link. It was `<Link href="/signin">`, and
            `proxy.ts` sends a signed-in visitor away from `/signin` — so it
            landed back on the dashboard with the session intact. */}
        <DropdownMenuItem onSelect={() => void signOut(queryClient)}>
          <LogOut className={itemIcon} aria-hidden="true" />
          {t("sign-out")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
