"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { dismissNotFoundUrl, listRedirects } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import type { Missed, Redirect } from "./links";

/**
 * Somebody's own rule is on this path already, perhaps paused: the way to it,
 * or the address out of the queue.
 */
export function RuleExistsDialog({ record, onClose }: CustomDialogProps) {
  const { error, record: missed } = record as Refusal<Missed>;
  const { config, perform, reading, t, viewHref } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const dialog = config.dialogs.nfRuleExists!;
  const { record: rule } = useRecord<Redirect>({
    operation: listRedirects,
    query: () => ({ search: missed.path, pageSize: "100" }),
    pick: ({ redirects }: Answer<"listRedirects">) =>
      redirects.find(({ sourcePath }) => sourcePath === missed.path),
  });

  const dismiss = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await perform(dismissNotFoundUrl, { params: { id: missed.id } });
      toast({ title: t(dialog.toast!), variant: "success" });
      onClose();
    } catch (refused) {
      if (!isAppError(refused)) throw refused;
      setFailure(refused.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody className="flex flex-col gap-5">
        <Alert
          variant="warning"
          title={error.message}
          message={
            rule ? (
              <Link className="underline" href={viewHref("redirect", { id: rule.id })}>
                {words("open-rule")}
              </Link>
            ) : (
              ""
            )
          }
        />
        <FactList
          items={[
            {
              id: "from",
              label: words("rule-from"),
              value: <bdi>{missed.path}</bdi>,
              missingReason: words("rule-unread"),
            },
            {
              id: "to",
              label: words("rule-to"),
              value: rule && <bdi>{rule.target}</bdi>,
              missingReason: words("rule-unread"),
            },
          ]}
        />
        {failure && <Alert variant="danger" title={tPages("not-saved")} message={failure} />}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("cancel")}
        </Button>
        <Button type="button" loading={busy} onClick={() => void dismiss()}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
