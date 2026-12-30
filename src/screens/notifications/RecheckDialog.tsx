"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { isAppError } from "@/lib/api/app-error";
import { bindNotificationChannelPattern } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { PatternCheck } from "./PatternCheck";
import type { Pattern } from "./patterns";

/** The same binding sent again, for what the gateway says of the pattern now. */
export function RecheckDialog({ record, onClose }: CustomDialogProps) {
  const { audience, eventKey, locale, params, patternRef } = record as Pattern;
  const { config, perform, t } = usePage();
  const tPages = useTranslations("pages");
  const [busy, setBusy] = React.useState(false);
  const [answer, setAnswer] = React.useState<Answer<"bindNotificationChannelPattern">>();
  const [failure, setFailure] = React.useState<string>();
  const dialog = config.dialogs.recheck!;

  const check = async () => {
    setBusy(true);
    setFailure(undefined);
    try {
      setAnswer(
        (await perform(bindNotificationChannelPattern, {
          body: {
            audience: audience as Body<"bindNotificationChannelPattern">["audience"],
            eventKey,
            locale,
            params,
            patternRef,
          } satisfies Body<"bindNotificationChannelPattern">,
        })) as Answer<"bindNotificationChannelPattern">,
      );
    } catch (error) {
      setFailure(isAppError(error) ? error.message : tPages("not-saved-body"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name: `${eventKey} · ${locale}` }} />
      <ModalBody className="empty:hidden">
        <div role="status" className="empty:hidden">
          {answer && <PatternCheck answer={answer} />}
          {failure && <Alert variant="danger" title={tPages("not-saved")} message={failure} />}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages(answer ? "close" : "cancel")}
        </Button>
        {!answer && (
          <Button type="button" onClick={() => void check()} loading={busy} disabled={busy}>
            {t(dialog.confirm.label)}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
