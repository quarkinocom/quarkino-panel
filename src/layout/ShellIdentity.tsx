"use client";

import { ChevronsUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { useBranding } from "@/components/common/BrandingProvider";
import BrandLogo from "@/components/common/BrandLogo";
import { WorkspaceSwitcher } from "@/components/ui/workspace-switcher";
import { cn } from "@/lib/cn";
import { currentOf } from "@/lib/workspace/resolve";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";

/**
 * Whose panel this is, and which workspace of theirs the operator is in.
 *
 * With somewhere else to go it opens the list of workspaces; with one, or none,
 * it is the way home. Never a menu with a single entry.
 *
 * `compact` keeps the mark alone, for the rail, and keeps the words in the name.
 */
export function ShellIdentity({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const t = useTranslations("workspace");
  const brand = useBranding();
  const { workspaces, state, select } = useWorkspace();
  const current = currentOf(state);
  const switches = workspaces.length > 1 && current !== null;

  const content = (
    <>
      {/* The space keeps the mark's name and the workspace's two words. */}
      <BrandLogo markOnly size={36} />{" "}
      <span className={compact ? "sr-only" : "min-w-0 flex-1 text-start"}>
        {/* Said by the mark already. */}
        <span
          aria-hidden="true"
          className="text-theme-sm text-foreground block truncate font-semibold"
        >
          <bdi>{brand.name}</bdi>
        </span>
        {current && (
          <span className="text-foreground-subtle block truncate text-xs">
            <span className="sr-only">{t("label")}: </span>
            <bdi>{current.name}</bdi>
          </span>
        )}
      </span>
      {switches && !compact && (
        <ChevronsUpDown aria-hidden="true" className="text-foreground-subtle size-4 shrink-0" />
      )}
    </>
  );
  const shape = cn(
    "rounded-control hover:bg-surface-raised focus-visible:outline-ring flex min-h-11 min-w-0 items-center gap-2.5 px-2 py-1 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2",
    compact && "justify-center",
    className,
  );

  if (!switches) {
    return (
      <Link href="/" className={shape}>
        {content}
      </Link>
    );
  }
  return (
    <WorkspaceSwitcher
      workspaces={workspaces}
      current={current}
      onSelect={select}
      trigger={
        <button type="button" className={shape}>
          {content}
        </button>
      }
    />
  );
}
