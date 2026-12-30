"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { useToast } from "@/components/ui/toast";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { deleteRole, listRoles } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { useApi, useApiMutation } from "@/lib/api/react/hooks";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { CustomDialogProps, RowSource } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import { useRows } from "@/lib/pages/PageTable";
import { fillPath } from "@/lib/pages/schema";

import { takenOver } from "../orders/DialogForm";
import { leavesNoAdministrator, NoAdministrator } from "../users/no-administrator";
import { holdsAll, type Role } from "./capabilities";
import { roleName } from "./system-roles";

const ROLES: RowSource<Role> = {
  operation: listRoles,
  rowId: ({ id }) => id,
  rowName: ({ name }) => name,
};
const EVERY = emptyListQuery(100);

/** Where the people who hold it go: a role this operator holds all of, since no other may be given. */
function NextRole({
  role,
  value,
  onChange,
}: {
  role: Role;
  value: string;
  onChange: (id: string) => void;
}) {
  const { reading, t } = usePage();
  const tPages = useTranslations("pages");
  const mine = useSession().session?.capabilities;
  const { result, error } = useRows(ROLES as RowSource<unknown>, EVERY);
  return (
    <FormField
      label={t("dialogs.reassign.fields.to.label")}
      description={t("dialogs.reassign.fields.to.help")}
      error={error && !result ? tPages("choices-failed") : undefined}
      required
    >
      <NativeSelect value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{reading.words("choose-role")}</option>
        {((result?.items ?? []) as Role[])
          .filter((one) => one.id !== role.id && holdsAll(mine, one.capabilities))
          .map((one) => (
            <option key={one.id} value={one.id}>
              {roleName(one, reading.words)}
            </option>
          ))}
      </NativeSelect>
    </FormField>
  );
}

/**
 * Both of the design's ways to delete a role, because which one it is depends on
 * the role: nobody holds it, or its holders have to go somewhere first.
 */
export function DeleteRoleDialog({ record, onClose }: CustomDialogProps) {
  const role = record as Role;
  const { config, params, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const api = useApi();
  const [next, setNext] = React.useState("");
  const [refused, setRefused] = React.useState<AppError>();
  // Members of organisations and open invitations hold it too, and only the
  // server counts them: it says so when the delete is refused.
  const [inUse, setInUse] = React.useState<{ count: number | null }>();
  const held = role.userCount > 0 || inUse !== undefined;
  const where = held ? "dialogs.reassign" : "dialogs.delete";

  // Not the page's own `perform`: where the holders go is in the address.
  const { mutateAsync } = useApiMutation<unknown, void>(
    { resource: config.id, invalidate: "none" },
    () =>
      api.request({
        method: deleteRole.method,
        path: fillPath(deleteRole.path, { id: role.id }),
        query: held ? { reassignTo: next } : undefined,
      }),
  );

  if (refused) return <NoAdministrator error={refused} onClose={onClose} />;
  return (
    <ConfirmDialog
      // Refused as in use, it is another question, with its own button.
      key={where}
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t(`${where}.title`, { name: roleName(role, reading.words) })}
      description={
        inUse?.count ? reading.words("reassign-count", { count: inUse.count }) : t(`${where}.body`)
      }
      confirmLabel={t(`${where}.confirm.label`)}
      cancelLabel={tPages("cancel")}
      typed={held ? role.key : undefined}
      disabled={held && next === ""}
      onConfirm={async () => {
        try {
          await mutateAsync();
        } catch (error) {
          if (leavesNoAdministrator(error)) {
            setRefused(error);
            return takenOver();
          }
          if (!isAppError(error) || error.key !== "role.still_assigned" || held) throw error;
          const count = error.details?.count;
          setInUse({ count: typeof count === "number" ? count : null });
          return takenOver();
        }
        toast({ title: t(`${where}.toast`), variant: "success" });
        // On its own page there is nothing left to read.
        if (params.id === role.id) tools.go("list");
        tools.refresh();
      }}
    >
      {held && (
        <div className="flex flex-col gap-4">
          <NextRole role={role} value={next} onChange={setNext} />
          <Note tone="danger">{t("dialogs.reassign.callout.body")}</Note>
        </div>
      )}
    </ConfirmDialog>
  );
}
