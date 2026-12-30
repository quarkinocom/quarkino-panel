"use client";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { useSession } from "@/lib/api/react/SessionProvider";
import { listMyOrganizations } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { RecordSource } from "@/lib/pages/binding";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { useWorkspace } from "@/lib/workspace/WorkspaceProvider";

import type { Schedule } from "./reports";

const mine: RecordSource<Answer<"listMyOrganizations">["organizations"]> = {
  operation: listMyOrganizations,
  params: () => ({}),
  pick: ({ organizations }: Answer<"listMyOrganizations">) => organizations,
};

/** Over the schedule of another organisation: it is read here, and changed by acting there. */
export function OfAnother({ record: { organization } }: { record: Schedule }) {
  const { words } = usePage().reading;
  const { workspaceId } = useSession();
  const { select } = useWorkspace();
  const other = Boolean(organization && workspaceId && organization.id !== workspaceId);
  const { record: organizations } = useRecord(other ? mine : undefined);
  if (!other || !organization) return null;
  // Only one of their own can be acted in, and a request names it by its key.
  const there = organizations?.find(
    ({ id, status }) => id === organization.id && status === "ACTIVE",
  );
  const { name } = organization;
  return (
    <Alert
      variant="info"
      title={words("of-other-title", { name })}
      message={words("of-other-body")}
      {...(there && {
        action: { label: words("act-in", { name }), onSelect: () => select(there.key) },
      })}
    />
  );
}
