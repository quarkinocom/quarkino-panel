"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { useToast } from "@/components/ui/toast";
import { isAppError, type AppError } from "@/lib/api/app-error";
import {
  deleteExportDestination,
  deleteExportSchedule,
  listExportDestinations,
  updateExportSchedule,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { CustomDialogProps, RecordSource } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

type Destination = Row<"listExportDestinations", "destinations">;

/** Schedules still deliver here; the refusal names those this person may change. */
const IN_USE = "transfer.destination.in_use";

interface Holding {
  id: string;
  name: string;
  exporterKey: string;
  /** `false` where the module it belongs to is off: it can be deleted, not moved. */
  installed: boolean;
}

interface InUse {
  message: string;
  schedules: readonly Holding[];
  /** How many more there are that only a colleague may see. */
  hidden: number;
}

const inUseOf = ({ message, details }: AppError): InUse => ({
  message,
  schedules: Array.isArray(details?.schedules) ? (details.schedules as Holding[]) : [],
  hidden: typeof details?.hidden === "number" ? details.hidden : 0,
});

const everyDestination: RecordSource<readonly Destination[]> = {
  operation: listExportDestinations,
  pick: (answer: Answer<"listExportDestinations">) => answer.destinations ?? [],
};

/**
 * Deletes a destination. While schedules deliver to it the server refuses and
 * names them, and that answer takes the question's place: each is moved or
 * deleted from here, and then the destination can go.
 */
export function DeleteDestinationDialog({ record, onClose }: CustomDialogProps) {
  const { id = "", label = "" } = record as Destination;
  const { config, offered, params, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [inUse, setInUse] = React.useState<InUse | null>(null);
  const [asked, setAsked] = React.useState<{ to: "move" | "delete"; one: Holding } | null>(null);

  const settled = (one: Holding) => {
    setInUse(
      (held) => held && { ...held, schedules: held.schedules.filter(({ id }) => id !== one.id) },
    );
    setAsked(null);
  };

  if (asked?.to === "move") {
    return (
      <MoveSchedule
        from={id}
        schedule={asked.one}
        onBack={() => setAsked(null)}
        onMoved={() => settled(asked.one)}
      />
    );
  }
  if (asked) {
    const { one } = asked;
    return (
      <ConfirmDialog
        key={one.id}
        open
        onOpenChange={(open) => {
          if (!open) setAsked(null);
        }}
        tone="danger"
        title={t("dialogs.deleteSchedule.title", { name: one.name })}
        description={t("dialogs.deleteSchedule.body")}
        confirmLabel={t("dialogs.deleteSchedule.confirm.label")}
        cancelLabel={words("in-use-back")}
        onConfirm={async () => {
          await perform(deleteExportSchedule, { params: { id: one.id } });
          toast({ title: t("dialogs.deleteSchedule.toast"), variant: "success" });
          settled(one);
          return new Promise<never>(() => {});
        }}
      />
    );
  }

  const free = inUse !== null && inUse.schedules.length === 0 && inUse.hidden === 0;
  if (inUse && !free) {
    return (
      <Modal isOpen onClose={onClose} layout="sections">
        <DialogHeading
          dialog={{ ...config.dialogs.deleteInUse!, body: undefined }}
          values={{ name: label }}
        />
        <ModalBody scroll className="flex flex-col gap-4">
          <p className="text-theme-sm text-foreground leading-prose">{inUse.message}</p>
          <ItemGroup aria-label={words("in-use-seen")}>
            {inUse.schedules.map((one) => (
              <Item key={one.id} variant="outline" size="sm">
                <ItemContent>
                  <ItemTitle>
                    <bdi>{one.name}</bdi>
                  </ItemTitle>
                  <ItemDescription>
                    {one.installed ? <bdi dir="ltr">{one.exporterKey}</bdi> : words("in-use-off")}
                  </ItemDescription>
                </ItemContent>
                {one.installed
                  ? offered(updateExportSchedule) && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setAsked({ to: "move", one })}
                      >
                        {words("in-use-move")}
                      </Button>
                    )
                  : offered(deleteExportSchedule) && (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => setAsked({ to: "delete", one })}
                      >
                        {t("dialogs.deleteSchedule.confirm.label")}
                      </Button>
                    )}
              </Item>
            ))}
            {inUse.hidden > 0 && (
              <Item variant="outline" size="sm">
                <ItemContent>
                  <ItemTitle>{words("in-use-hidden", { count: inUse.hidden })}</ItemTitle>
                  <ItemDescription>{words("in-use-hidden-why")}</ItemDescription>
                </ItemContent>
              </Item>
            )}
          </ItemGroup>
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {tPages("close")}
          </Button>
        </ModalFooter>
      </Modal>
    );
  }
  return (
    <ConfirmDialog
      key={free ? "again" : "first"}
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={t("dialogs.delete.title", { name: label })}
      description={
        free ? `${words("in-use-free")} ${t("dialogs.delete.body")}` : t("dialogs.delete.body")
      }
      confirmLabel={t("dialogs.delete.confirm.label")}
      cancelLabel={tPages("cancel")}
      onConfirm={async () => {
        try {
          await perform(deleteExportDestination, { params: { id } });
        } catch (error) {
          if (!isAppError(error) || error.key !== IN_USE) throw error;
          setInUse(inUseOf(error));
          // The question gives way to the answer, and is not closed.
          return new Promise<never>(() => {});
        }
        toast({ title: t("dialogs.delete.toast"), variant: "success" });
        // On its own page there is nothing left to read.
        if (params.id === id) tools.go("list");
      }}
    />
  );
}

/** Points one schedule at another destination; what it sends, and when, stays as it is. */
function MoveSchedule({
  from,
  schedule,
  onBack,
  onMoved,
}: {
  from: string;
  schedule: Holding;
  onBack: () => void;
  onMoved: () => void;
}) {
  const { perform, reading, t } = usePage();
  const toast = useToast();
  const [to, setTo] = React.useState("");
  const { record: destinations } = useRecord(everyDestination);
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onBack();
      }}
      title={t("dialogs.moveSchedule.title", { name: schedule.name })}
      description={t("dialogs.moveSchedule.body")}
      confirmLabel={t("dialogs.moveSchedule.confirm.label")}
      cancelLabel={reading.words("in-use-back")}
      disabled={!to}
      onConfirm={async () => {
        await perform(updateExportSchedule, {
          params: { id: schedule.id },
          body: { destinationId: to } satisfies Body<"updateExportSchedule">,
        });
        toast({ title: t("dialogs.moveSchedule.toast"), variant: "success" });
        onMoved();
        return new Promise<never>(() => {});
      }}
    >
      <FormField label={t("dialogs.moveSchedule.fields.destinationId.label")} required>
        <NativeSelect value={to} onChange={(event) => setTo(event.target.value)}>
          <option value="" />
          {(destinations ?? [])
            .filter(({ id }) => id !== from)
            .map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
        </NativeSelect>
      </FormField>
    </ConfirmDialog>
  );
}
