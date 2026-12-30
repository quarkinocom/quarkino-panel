"use client";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { AppError } from "@/lib/api/app-error";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

/** In place of an account that was merged: which one took its place. */
export function MergedAccount({ error }: { error: AppError }) {
  const { reading, viewHref } = usePage();
  const { words } = reading;
  const into = error.details?.mergedIntoId;
  return (
    <EmptyState
      icon={<PageIcon name="users" className="size-6" />}
      title={words("merged-title")}
      description={words("merged-body")}
      action={
        typeof into === "string" ? (
          <Button asChild size="sm">
            <Link href={viewHref("detail", { id: into })}>{words("merged-open")}</Link>
          </Button>
        ) : null
      }
    />
  );
}
