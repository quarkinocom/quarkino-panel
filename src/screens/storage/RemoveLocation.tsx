"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { deleteStorageLocation, listUploadPolicies } from "@/lib/api/generated/quarkino-operations";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { takenOver } from "../orders/DialogForm";
import { live, type Migration } from "./storage";

const IN_USE = "storage.location_in_use";
const IN_MIGRATION = "storage.location_in_migration";
const KEEPS_COPIES = "storage.location_keeps_copies";
const ROLES: ReadonlySet<unknown> = new Set(["private", "fallback", "mirror"]);

/** Where a location that is still in use can be taken out of it, and why it was not removed. */
function NotRemoved({
  name,
  error,
  migration,
  onRoles,
  onClose,
}: {
  name: string;
  error: AppError;
  migration: Migration | null;
  onRoles: () => void;
  onClose: () => void;
}) {
  const { offered, reading, viewHref } = usePage();
  const { words } = reading;
  const by = Array.isArray(error.details?.by) ? error.details.by : [];
  // One move runs at a time, and the status names the latest.
  const moving =
    migration && (live(migration) || migration.sourceDeleteRequestedAt) ? migration.id : null;
  const way = (href: string, label: string) => (
    <Button asChild variant="outline">
      <Link href={href}>{label}</Link>
    </Button>
  );
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <ModalHeader title={words("not-removed", { name })} />
      <ModalBody>
        <p className="text-theme-sm text-foreground leading-prose">{error.message}</p>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
        {error.key === IN_MIGRATION &&
          way(
            moving ? viewHref("migration", { id: moving }) : viewHref("migrations"),
            words("to-migration"),
          )}
        {by.includes("active") && way(viewHref("start"), words("to-move"))}
        {by.includes("upload_policies") &&
          offered(listUploadPolicies) &&
          way("/system/upload-policies", words("to-policies"))}
        {by.some((role) => ROLES.has(role)) && (
          <Button
            type="button"
            onClick={() => {
              onClose();
              onRoles();
            }}
          >
            {words("to-roles")}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}

/**
 * Removing a location's settings, or forgetting a former mirror whose settings
 * have gone already. One that was the mirror holds copies nothing else names, so
 * it goes only once the operator has said that they stay there.
 */
export function RemoveLocation({
  name,
  configured,
  wasMirror,
  migration,
  onRoles,
  onClose,
}: {
  name: string;
  configured: boolean;
  wasMirror: boolean;
  migration: Migration | null;
  onRoles: () => void;
  onClose: () => void;
}) {
  const { perform, reading } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [refused, setRefused] = React.useState<AppError>();
  // The status was read before it stopped being the mirror: the server says so.
  const [keeps, setKeeps] = React.useState<string>();
  const [forget, setForget] = React.useState(false);
  const asks = wasMirror || keeps !== undefined;

  if (refused) {
    return (
      <NotRemoved
        name={name}
        error={refused}
        migration={migration}
        onRoles={onRoles}
        onClose={onClose}
      />
    );
  }
  return (
    <ConfirmDialog
      key={keeps === undefined ? "ask" : "keeps"}
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      tone="danger"
      title={words(configured ? "remove-title" : "forget-title", { name })}
      description={words(configured ? "remove-body" : "forget-body")}
      confirmLabel={words(configured ? "remove" : "forget")}
      cancelLabel={tPages("cancel")}
      disabled={asks && !forget}
      onConfirm={async () => {
        try {
          await perform(deleteStorageLocation, {
            params: { name },
            ...(asks && { query: { forgetCopies: "true" } }),
          });
        } catch (error) {
          if (!isAppError(error)) throw error;
          if (error.key === KEEPS_COPIES && !asks) {
            setKeeps(error.message);
          } else if (error.key === IN_USE || error.key === IN_MIGRATION) {
            setRefused(error);
          } else throw error;
          return takenOver();
        }
        toast({ title: words(configured ? "removed" : "forgotten", { name }), variant: "success" });
      }}
    >
      {asks && (
        <div className="flex flex-col gap-3">
          {configured && <Note tone="warning">{keeps ?? words("keeps-copies", { name })}</Note>}
          <FormField label={words("forget-copies")} orientation="horizontal">
            <Checkbox checked={forget} onCheckedChange={(next) => setForget(next === true)} />
          </FormField>
        </div>
      )}
    </ConfirmDialog>
  );
}
