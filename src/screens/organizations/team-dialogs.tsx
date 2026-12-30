"use client";
import { useTranslations } from "next-intl";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { updateDepartment } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { DialogForm } from "../orders/DialogForm";
import { handover, teamName, type Team } from "./teams";

/** The team holds open conversations: which other one takes them, in the same write. */
export function TeamHandoverDialog({ record, onClose }: CustomDialogProps) {
  const { error, record: team } = record as Refusal<Team>;
  const { perform, reading } = usePage();
  return (
    <DialogForm
      id="teamHandover"
      values={{ name: teamName(team, reading) }}
      bindings={handover(team)}
      onClose={onClose}
      onSubmit={async ({ reassignTo }) => {
        await perform(updateDepartment, {
          params: { id: team.id },
          body: {
            isActive: false,
            reassignTo: String(reassignTo),
          } satisfies Body<"updateDepartment">,
        });
        onClose();
      }}
    >
      <Alert variant="warning" title={error.message} />
    </DialogForm>
  );
}

/** Records still name the team: how many, and the way that can be taken back. */
export function TeamInUseDialog({ record, onClose }: CustomDialogProps) {
  const { error, record: team } = record as Refusal<Team>;
  const { config, reading, t, tools } = usePage();
  const tPages = useTranslations("pages");
  const dialog = config.dialogs.teamInUse!;
  const name = teamName(team, reading);
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name }} />
      <ModalBody>
        <Alert variant="warning" title={error.message} />
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("cancel")}
        </Button>
        {team.isActive && (
          <Button type="button" onClick={() => tools.open("teamOff", team, name)}>
            {t(dialog.confirm.label)}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
