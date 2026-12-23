"use client";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonText } from "@/components/ui/skeleton";
import { TreeView } from "@/components/ui/tree-view";
import { listPermissions } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { PageColumns, ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { resourceName } from "./resources";

/** Every fine permission there is, by group and resource. For reading only. */
export function PermissionCatalogue() {
  const { words } = usePage().reading;
  const asked = useRecord<Answer<"listPermissions">>({ operation: listPermissions });
  if (!asked.record) {
    return asked.error ? (
      <ReadFailure error={asked.error} onRetry={() => void asked.refetch()} />
    ) : (
      <SkeletonText lines={8} />
    );
  }

  const nodes = asked.record.groups.map((group) => ({
    id: group.key,
    label: group.label,
    children: group.resources.map((resource) => ({
      id: `${group.key} ${resource.key}`,
      label: resource.developerOnly
        ? `${resourceName(resource.key, resource.label, words)} · ${words("install-only")}`
        : resourceName(resource.key, resource.label, words),
      children: resource.actions.map(({ label, permission }) => ({
        id: permission,
        label: words("permission-node", { label, permission }),
      })),
    })),
  }));

  return (
    <PageColumns
      main={
        nodes.length === 0 ? (
          <EmptyState
            title={words("no-permissions")}
            action={
              <Button type="button" variant="outline" onClick={() => void asked.refetch()}>
                {words("read-again")}
              </Button>
            }
          />
        ) : (
          <Card>
            <CardContent>
              <TreeView
                nodes={nodes}
                label={words("tree")}
                defaultExpanded={nodes.map(({ id }) => id)}
              />
            </CardContent>
          </Card>
        )
      }
      side={
        <Alert
          variant="info"
          title={words("vocabularies-title")}
          message={words("vocabularies-body")}
        />
      }
    />
  );
}
