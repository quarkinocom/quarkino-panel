"use client";
import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { useLastRun } from "./LastRun";
import type { Quote } from "./QuoteDialog";

/** Why nothing was started, by the server's key, and the dialog that says it. */
export const REFUSED_RUNS: Readonly<Record<string, string>> = {
  "translation_bulk.nothing_to_do": "runEmpty",
  "translation_bulk.already_running": "runBusy",
  "translation_bulk.published_needs_publish": "runNoPublish",
};

export type RefusedRun = Quote & { reason: string };

/** A start the server refused, in its own sentence, with the way on. */
export const refusedRun = (id: string) =>
  function RunRefused({ record, onClose }: CustomDialogProps) {
    const { config, reading, tools, viewHref } = usePage();
    const { words } = reading;
    const { reason, asked } = record as RefusedRun;
    const [running] = useLastRun();
    return (
      <Modal isOpen onClose={onClose} layout="sections">
        <DialogHeading dialog={config.dialogs[id]!} />
        <ModalBody>
          <Note tone={id === "runEmpty" ? "info" : "warning"}>{reason}</Note>
        </ModalBody>
        <ModalFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {words("close")}
          </Button>
          {id === "runBusy" ? (
            running && (
              <Button asChild>
                <Link href={viewHref("run", { id: running })}>{words("see-run")}</Link>
              </Button>
            )
          ) : (
            <Button type="button" onClick={() => tools.open("bulk", { asked })}>
              {words("choose-others")}
            </Button>
          )}
        </ModalFooter>
      </Modal>
    );
  };

/** There is no price where no service would do the work, and so nothing to start. */
export function NotPriced({ record, onClose }: CustomDialogProps) {
  const { config, reading, t } = usePage();
  const { words } = reading;
  const dialog = config.dialogs.quoteNone!;
  const { estimate } = record as Quote;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody className="flex flex-col gap-5">
        <Alert
          variant="warning"
          title={words("not-priced-title")}
          message={t(dialog.callout!.body)}
        />
        <FactList
          items={[
            {
              id: "entries",
              label: words("entries"),
              missingReason: words("not-priced"),
              value: new Intl.NumberFormat(reading.locale).format(estimate.entries),
            },
            {
              id: "cost",
              label: words("cost"),
              value: words("not-priced"),
              missingReason: words("not-priced"),
            },
          ]}
        />
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {words("close")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
