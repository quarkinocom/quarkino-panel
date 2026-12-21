"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { isAppError } from "@/lib/api/app-error";
import {
  testNotificationChannel,
  testNotificationEvent,
  testSendNotificationTemplate,
  verifyNotificationChannel,
} from "@/lib/api/generated/quarkino-operations";
import type { Operation } from "@/lib/api/operations";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps, RequestParts } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { Channel, NotificationEvent, OpenText } from "./notifications";
import { outcomeOf, sentTextOutcome, type Outcome } from "./trials";

/**
 * Something tried once, and what came of it.
 *
 * What was sent is not sent again from the same dialog: after any answer its
 * button is gone. Without an answer it may still have gone out, and that is
 * said instead of offering another try.
 */
function TrialDialog({
  id,
  name,
  sends,
  operation,
  parts,
  read,
  onClose,
}: {
  id: "verify" | "test" | "eventTest" | "testSend";
  name: string;
  /** Whether people get a message from it. */
  sends: boolean;
  operation: Operation;
  parts: RequestParts;
  read: (answer: unknown) => Outcome;
  onClose: () => void;
}) {
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const { session } = useSession();
  const tPages = useTranslations("pages");
  const [busy, setBusy] = React.useState(false);
  const [outcome, setOutcome] = React.useState<Outcome | null>(null);
  const started = React.useRef(false);
  const dialog = config.dialogs[id]!;

  const start = async () => {
    // Two quick presses are one: the button is not disabled until the next render.
    if (started.current) return;
    started.current = true;
    setBusy(true);
    try {
      setOutcome(read(await perform(operation, parts)));
    } catch (error) {
      const refused = isAppError(error) && error.status > 0 && error.status < 500;
      setOutcome(
        sends && !refused
          ? { tone: "warning", title: words("unsure"), lines: [words("unsure-body")] }
          : {
              tone: "danger",
              title: words(sends ? "test-bad" : "check-bad"),
              lines: [isAppError(error) ? error.message : tPages("not-saved-body")],
            },
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading
        dialog={dialog}
        values={{ name, who: session?.email || session?.displayName || "" }}
      />
      <ModalBody scroll className="flex flex-col gap-4">
        {dialog.callout && !outcome && (
          <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>
        )}
        {/* There before the answer is, so the answer is heard when it comes. */}
        <div role="status" className="empty:hidden">
          {outcome && (
            <Alert
              variant={outcome.tone}
              title={outcome.title}
              message={outcome.lines.map((line) => (
                <span key={line} dir="auto" className="block wrap-anywhere">
                  {line}
                </span>
              ))}
            />
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {outcome ? words("close") : tPages("cancel")}
        </Button>
        {!outcome && (
          <Button type="button" onClick={() => void start()} loading={busy} disabled={busy}>
            {t(dialog.confirm.label)}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}

export function VerifyDialog({ record, onClose }: CustomDialogProps) {
  const { id, name } = record as Channel;
  const { reading } = usePage();
  return (
    <TrialDialog
      id="verify"
      name={name}
      sends={false}
      operation={verifyNotificationChannel}
      parts={{ params: { id } }}
      read={(answer) => outcomeOf(answer as Answer<"verifyNotificationChannel">, reading, "check")}
      onClose={onClose}
    />
  );
}

export function TestDialog({ record, onClose }: CustomDialogProps) {
  const { id, name } = record as Channel;
  const { reading } = usePage();
  return (
    <TrialDialog
      id="test"
      name={name}
      sends
      operation={testNotificationChannel}
      parts={{ params: { id } }}
      read={(answer) => outcomeOf(answer as Answer<"testNotificationChannel">, reading, "test")}
      onClose={onClose}
    />
  );
}

export function EventTestDialog({ record, onClose }: CustomDialogProps) {
  const { key, label } = record as NotificationEvent;
  const { reading } = usePage();
  return (
    <TrialDialog
      id="eventTest"
      name={label}
      sends
      operation={testNotificationEvent}
      parts={{ params: { key } }}
      read={(answer) => outcomeOf(answer as Answer<"testNotificationEvent">, reading, "test")}
      onClose={onClose}
    />
  );
}

/** One text as it is saved. There is no place for an address, and the server refuses one. */
export function TestSendDialog({ record, onClose }: CustomDialogProps) {
  const { audience, locale, name } = record as OpenText;
  const { reading } = usePage();
  return (
    <TrialDialog
      id="testSend"
      name={name}
      sends
      operation={testSendNotificationTemplate}
      parts={{ body: { audience, locale } satisfies Body<"testSendNotificationTemplate"> }}
      read={(answer) => sentTextOutcome(answer as Answer<"testSendNotificationTemplate">, reading)}
      onClose={onClose}
    />
  );
}
