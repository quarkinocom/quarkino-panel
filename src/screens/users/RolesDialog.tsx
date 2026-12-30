"use client";

import { replaceUserRoles } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { usePage } from "@/lib/pages/PageProvider";

import { useMayGive } from "../roles/giving";
import { DialogForm } from "../orders/DialogForm";
import { rolesField } from "./roles-field";
import type { HeldRoles } from "./users";

/**
 * The roles of one account. Only a role below the operator's own, whose every
 * capability they hold, is offered, since the server refuses to hand out more; one the account
 * already has is always there, or saving would take it away unseen.
 */
export function RolesDialog({ record, onClose }: CustomDialogProps) {
  const held = record as HeldRoles;
  const { perform } = usePage();
  const mayGive = useMayGive();
  const fields = rolesField(held, mayGive);
  return (
    <DialogForm
      id="roles"
      values={{ name: held.user?.displayName ?? "" }}
      bindings={fields}
      initial={{ roleIds: held.roles.map(({ id }) => id) }}
      onClose={onClose}
      onSubmit={async ({ roleIds }) => {
        await perform(replaceUserRoles, {
          params: { id: held.userId },
          body: { roleIds: (roleIds ?? []) as string[] } satisfies Body<"replaceUserRoles">,
        });
        onClose();
      }}
    />
  );
}
