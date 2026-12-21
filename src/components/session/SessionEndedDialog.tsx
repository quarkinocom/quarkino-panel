"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/ui/modal";
import { currentSession } from "@/lib/api/react/session-refresh";
import type { Session } from "@/lib/api/session/capabilities";

export interface SessionEndedDialogProps {
  open: boolean;
  /** Carry on with this page, now that a session exists again. */
  onResume: () => void;
  /** Give the page up and go through sign-in, the way an ended session usually does. */
  onLeave: () => void;
}

/**
 * The session ended while a form on this page held unsaved input.
 *
 * It says the one thing the operator must know first — **nothing was saved** —
 * and then offers the only way to keep what they typed: sign in again in
 * another tab, where this page and its form are not thrown away, and come back.
 * Leaving is offered too, and named for what it costs.
 *
 * Continuing is two steps on purpose. The tab keeps no record of who it
 * belonged to, and a session re-created in another tab is whoever signed in
 * there — so before the page carries on, it says who that is. A form filled in
 * as one operator and sent as another is exactly the mistake a person reading
 * one line can prevent and no check in this tab can.
 *
 * Not dismissable. Escape and an outside click would close it onto a page
 * whose every request is refused, with no second chance to be told why:
 * the coordinator reports an ended session once.
 */
export function SessionEndedDialog({ open, onResume, onLeave }: SessionEndedDialogProps) {
  const t = useTranslations("session");
  const [checking, setChecking] = React.useState(false);
  const [found, setFound] = React.useState<Session | null | undefined>(undefined);

  const check = async () => {
    setChecking(true);
    setFound(await currentSession());
    setChecking(false);
  };

  return (
    <Modal
      isOpen={open}
      onClose={() => undefined}
      showCloseButton={false}
      layout="sections"
      size="sm"
    >
      <ModalHeader title={t("ended-title")} description={t("ended-unsaved")} />
      <ModalBody>
        {/* `role="status"` so the answer to "I've signed in again" is read out
            where it appears, without moving focus off the button pressed. */}
        <p role="status" className="text-theme-sm text-foreground">
          {found === null && t("still-signed-out")}
          {found &&
            t.rich("signed-in-as", {
              // A backend that sends no display name has it read as the email,
              // and "op@x · op@x" reads as a fault rather than an identity.
              who: () => (
                <bdi className="font-medium">
                  {found.displayName && found.displayName !== found.email
                    ? `${found.displayName} · ${found.email}`
                    : found.email}
                </bdi>
              ),
            })}
        </p>
      </ModalBody>
      <ModalFooter className="flex-col items-stretch max-md:flex">
        {found ? (
          <Button type="button" onClick={onResume}>
            {t("continue")}
          </Button>
        ) : (
          <>
            <Button asChild>
              <a href="/signin" target="_blank" rel="noopener">
                {t("sign-in-new-tab")}
              </a>
            </Button>
            <Button type="button" variant="outline" loading={checking} onClick={check}>
              {t("signed-in-again")}
            </Button>
          </>
        )}
        <Button type="button" variant="ghost" onClick={onLeave}>
          {t("leave")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
