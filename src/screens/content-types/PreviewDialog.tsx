"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { setContentTypeSaleRules } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { shown, type SaleBody, type SaleRules } from "./sale-rules";

export interface PreviewRecord {
  rules: SaleRules;
  body: SaleBody;
  answer: Answer<"previewContentTypeSaleRules">;
}

/** The rules before and after, and the button that saves what was previewed. */
export function PreviewDialog({ record, onClose }: CustomDialogProps) {
  const { config, offered, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const { rules, body, answer } = record as PreviewRecord;
  const dialog = config.dialogs.salePreview!;

  const rows = [
    // The server's preview is of the values alone.
    ...(body.enabled === undefined
      ? []
      : [
          {
            key: "enabled",
            rule: words("is-sold"),
            panel: words("selling"),
            from: words(rules.enabled ? "yes" : "no"),
            to: words(body.enabled ? "yes" : "no"),
          },
        ]),
    ...answer.changes.map(({ key, panel, from, to }) => {
      const own = rules.panels.find((one) => one.key === panel);
      const rule = own?.fields.find((field) => field.key === key);
      return {
        key,
        rule: rule?.label ?? key,
        panel: own?.title ?? panel,
        from: shown(rule, from, reading),
        to: shown(rule, to, reading),
      };
    }),
  ];

  const save = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await perform(setContentTypeSaleRules, { params: { key: rules.typeKey }, body });
      toast({ title: t(dialog.toast!), variant: "success" });
      onClose();
    } catch (error) {
      if (!isAppError(error)) throw error;
      setFailure(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        <Table>
          <TableHeader>
            <TableRow>
              {["rule", "panel", "before", "after"].map((column) => (
                <TableHead key={column}>{words(column)}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ key, rule, panel, from, to }) => (
              <TableRow key={key}>
                <TableCell>
                  <span dir="auto">{rule}</span>
                </TableCell>
                <TableCell>
                  <span dir="auto">{panel}</span>
                </TableCell>
                <TableCell>
                  <bdi>{from}</bdi>
                </TableCell>
                <TableCell>
                  <bdi>{to}</bdi>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {failure && <Alert variant="danger" title={tPages("not-saved")} message={failure} />}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("cancel")}
        </Button>
        {offered(setContentTypeSaleRules) && (
          <Button type="button" loading={busy} onClick={() => void save()}>
            {t(dialog.confirm.label)}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
