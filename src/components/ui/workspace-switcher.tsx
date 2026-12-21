"use client";

import { ChevronsUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/cn";
import type { Workspace } from "@/lib/workspace/resolve";

export interface WorkspaceSwitcherProps {
  /** Every workspace the operator can be inside, in the order the backend gave. */
  workspaces: readonly Workspace[];
  /** The one they are inside now. */
  current: Workspace | null;
  onSelect: (id: string) => void;
  className?: string;
  /**
   * The button to open it from, where the caller has a place of its own to say
   * the workspace's name. It must still say it: `useWorkspace` knows which.
   */
  trigger?: React.ReactElement;
}

/**
 * Which workspace the operator is inside, and the way to another.
 *
 * **It says where you are before it offers to move you**: the trigger is the
 * current workspace's name, always, rather than an icon that has to be opened
 * to be read. An operator who cannot see which workspace they are in will act
 * in the wrong one.
 *
 * **Absent below two.** One workspace is nowhere to switch to, and a menu with
 * a single entry is furniture — the base's rule for a control with nothing to
 * do is that it is not drawn. It fetches nothing: the list is the caller's.
 *
 * The names are the backend's, in whatever script their owner typed, so each
 * one takes its direction from its own first strong character rather than the
 * page's (`dir="auto"`) and truncates from the end it was written from.
 */
export function WorkspaceSwitcher({
  workspaces,
  current,
  onSelect,
  className,
  trigger,
}: WorkspaceSwitcherProps) {
  const t = useTranslations("workspace");
  if (workspaces.length < 2 || current === null) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* A button of its own rather than `Button`, whose content sits in an
            inline-flex span of its own that a name cannot truncate inside: a
            long workspace name ran 10px off a 320px screen. The classes are
            `Button`'s outline ones, so the header's controls still read as one
            set. */}
        {trigger ?? (
          <button
            type="button"
            className={cn(
              "bg-surface text-foreground-muted ring-border-strong hover:bg-surface-raised rounded-control focus-visible:outline-ring flex h-11 max-w-56 min-w-0 items-center gap-2 px-3 text-sm font-medium ring-1 transition-colors ring-inset focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-(--tap-target)",
              className,
            )}
          >
            <span className="sr-only">{t("label")}: </span>
            <span dir="auto" className="text-foreground min-w-0 truncate">
              {current.name}
            </span>
            <ChevronsUpDown aria-hidden="true" className="text-foreground-subtle size-4 shrink-0" />
          </button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>{t("label")}</DropdownMenuLabel>
        {/* A radio group: exactly one workspace is current, and aria-checked
            says which, where a highlight would say it by colour alone. */}
        <DropdownMenuRadioGroup value={current.id} onValueChange={onSelect}>
          {workspaces.map((workspace) => (
            <DropdownMenuRadioItem key={workspace.id} value={workspace.id}>
              <span dir="auto" className="min-w-0 truncate">
                {workspace.name}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
