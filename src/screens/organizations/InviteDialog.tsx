"use client";
import { SkeletonText } from "@/components/ui/skeleton";
import {
  createOrganizationInvitation,
  listAssignableRoles,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { DialogForm } from "../orders/DialogForm";
import { invitation, NO_ROLE, roleIdOf } from "./roles";

/** An invitation, with a role only where the operator has one to give there. */
export function InviteDialog({ record, onClose }: CustomDialogProps) {
  const { id, name } = record as { id: string; name: string };
  const { offered, perform } = usePage();
  const readable = offered(listAssignableRoles);
  const roles = useRecord<Answer<"listAssignableRoles">>(
    readable
      ? {
          operation: listAssignableRoles,
          params: () => ({ id }),
          query: () => ({ pageSize: "100" }),
        }
      : undefined,
  );
  const some = (roles.record?.roles.length ?? 0) > 0;
  return (
    <DialogForm
      id={some ? "invite" : "inviteNoRole"}
      values={{ name }}
      bindings={invitation(id)}
      initial={{ roleId: NO_ROLE }}
      onClose={onClose}
      instead={
        !readable || roles.record ? undefined : roles.error ? (
          <ReadFailure error={roles.error} onRetry={() => void roles.refetch()} />
        ) : (
          <SkeletonText lines={3} />
        )
      }
      onSubmit={async ({ email, roleId }) => {
        const role = some ? roleIdOf(roleId) : null;
        await perform(createOrganizationInvitation, {
          params: { id },
          body: {
            email: String(email).trim(),
            ...(role && { roleId: role }),
          } satisfies Body<"createOrganizationInvitation">,
        });
        onClose();
      }}
    />
  );
}
