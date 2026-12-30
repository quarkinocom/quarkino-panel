"use client";
import { exportFormSubmissions, listForms } from "@/lib/api/generated/quarkino-operations";
import type { CustomDialogProps, FieldBindings } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { DialogForm } from "../orders/DialogForm";
import { formName, TAKES_PEOPLE_OUT } from "./submissions";

const fields: FieldBindings = {
  form: {
    name: "form",
    choices: { operation: listForms, choice: formName(({ id }) => id ?? "") },
  },
};

/** Every lead of the form that is picked, and what this role's file will not hold. */
export function ExportDialog({ onClose }: CustomDialogProps) {
  const { offered, perform, reading } = usePage();
  return (
    <DialogForm
      id="export"
      bindings={fields}
      onClose={onClose}
      onSubmit={async ({ form }) => {
        await perform(exportFormSubmissions, { params: { id: String(form ?? "") } });
        onClose();
      }}
    >
      {!offered(TAKES_PEOPLE_OUT) && <Note tone="info">{reading.words("export-no-people")}</Note>}
    </DialogForm>
  );
}
