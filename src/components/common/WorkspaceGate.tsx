"use client";

import { LockKeyhole } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";

/**
 * The page, unless the address names a workspace the operator is not in.
 *
 * That is a real state and a common one: an invitation revoked while the tab
 * was open, or a link sent by somebody who is a member. It is not answered by
 * quietly opening another workspace — acting in the wrong one is the failure
 * this whole feature exists to prevent — and not by the page, whose every
 * request would come back 403 one panel at a time. It is said once, in place of
 * the page, with the way out: the operator's default workspace, which is the
 * first the backend listed.
 */
export function WorkspaceGate({ children }: { children: React.ReactNode }) {
  const t = useTranslations("workspace");
  const { state, workspaces, select } = useWorkspace();
  const fallback = workspaces[0];
  if (state.kind !== "not-a-member" || !fallback) return children;

  return (
    <EmptyState
      level={1}
      icon={<LockKeyhole aria-hidden="true" />}
      title={t("unavailable-title")}
      description={t("unavailable-description")}
      action={
        <Button type="button" size="sm" onClick={() => select(fallback.id)}>
          {t("unavailable-choose", { name: fallback.name })}
        </Button>
      }
    />
  );
}
