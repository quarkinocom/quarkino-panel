"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { FormField } from "@/components/ui/form-field";
import { NativeSelect } from "@/components/ui/native-select";
import { useToast } from "@/components/ui/toast";
import { deleteRole, listRoles } from "@/lib/api/generated/quarkino-operations";
import { emptyListQuery } from "@/lib/api/list-query";
import { useApi, useApiMutation } from "@/lib/api/react/hooks";
import type { CustomDialogProps, RowSource } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import { useRows } from "@/lib/pages/PageTable";
import { fillPath } from "@/lib/pages/schema";

import type { Role } from "./capabilities";

const ROLES: RowSource<Role> = {
  operation: listRoles,
  rowId: ({ id }) => id,
  rowName: ({ name }) => name,
};
const EVERY = emptyListQuery(100);

/** Where the people who hold it go. The server judges whether this operator may give it. */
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
          .filter(({ id }) => id !== role.id)
          .map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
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
  const { config, params, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const api = useApi();
  const [next, setNext] = React.useState("");
  const held = role.userCount > 0;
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

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t(`${where}.title`, { name: role.name })}
      description={t(`${where}.body`)}
      confirmLabel={t(`${where}.confirm.label`)}
      cancelLabel={tPages("cancel")}
      typed={held ? role.key : undefined}
      disabled={held && next === ""}
      onConfirm={async () => {
        await mutateAsync();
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
