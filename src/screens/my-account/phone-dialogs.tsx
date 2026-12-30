"use client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isAppError, TRANSPORT_ERROR, type AppError } from "@/lib/api/app-error";
import {
  confirmMyPhoneChange,
  requestMyPhoneCode,
  updateMyProfile,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatDateTime, toLatinDigits } from "@/lib/format";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { CODE, NUMBER } from "./phone-fields";
import { profile as source, provesPresent, unverified } from "./profile";

type Outcome = Answer<"confirmMyPhoneChange">["outcome"];

/** Left to right in a sentence of either direction. */
const isolated = (number: string) => `\u2066${number}\u2069`;

/** Another number, which stays pending until its code comes back. */
export function PhoneDialog({ onClose }: CustomDialogProps) {
  const { config, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const { record: profile, error, refetch } = useRecord(source);
  const dialog = config.dialogs.phone!;
  const to = (next: string) => () => {
    onClose();
    tools.open(next);
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        {!profile ? (
          error ? (
            <ReadFailure error={error} onRetry={() => void refetch()} />
          ) : (
            <SkeletonText lines={3} />
          )
        ) : (
          <>
            {unverified(profile) && (
              <Note tone="info">
                {words("phone.unverified-note")}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-3 flex w-fit"
                  onClick={to("phoneVerify")}
                >
                  {words("phone.verify")}
                </Button>
              </Note>
            )}
            <PageForm
              groups={[
                {
                  id: "phone",
                  fields: (dialog.fields ?? []).filter(({ id }) => id !== "cur" || profile.phone),
                },
              ]}
              bindings={NUMBER}
              initial={{ current: profile.phone ? isolated(profile.phone) : "" }}
              submitLabel={t(dialog.confirm.label)}
              successMessage={t(dialog.toast!)}
              cancel={
                <Button type="button" variant="outline" onClick={onClose}>
                  {tPages("cancel")}
                </Button>
              }
              onSubmit={async ({ phone }) => {
                const answer = (await perform(updateMyProfile, {
                  body: {
                    phone: toLatinDigits(String(phone)).replace(/[^\d+]/g, ""),
                  } satisfies Body<"updateMyProfile">,
                })) as Answer<"updateMyProfile">;
                onClose();
                // The number it already has opens no change.
                if (answer.profile?.pendingPhone) tools.open("phoneCode");
              }}
            />
            {profile.phone && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="self-start"
                onClick={to("phoneRemove")}
              >
                {words("phone.remove")}
              </Button>
            )}
          </>
        )}
      </ModalBody>
    </Modal>
  );
}

/** The code that was texted to a new number. */
export function PhoneCodeDialog({ onClose }: CustomDialogProps) {
  const { perform } = usePage();
  const { record: profile, error, refetch } = useRecord(source);
  const pending = profile?.pendingPhone;
  return (
    <CodeDialog
      id="phoneCode"
      number={pending ?? undefined}
      until={profile?.pendingPhoneExpiresAt}
      failure={
        error && !profile ? <ReadFailure error={error} onRetry={() => void refetch()} /> : null
      }
      // The same request makes a new code, and the old one stops working.
      resend={() =>
        perform(updateMyProfile, { body: { phone: pending } satisfies Body<"updateMyProfile"> })
      }
      gives="cancelPhone"
      onClose={onClose}
    />
  );
}

/** The code for the number that is there and was never proved: texted as the dialog opens. */
export function PhoneVerifyDialog({ onClose }: CustomDialogProps) {
  const { perform, tools } = usePage();
  const { record: profile, error, refetch } = useRecord(source);
  const send = () => perform(requestMyPhoneCode);

  // A query and not an effect: asking twice voids the first code, and only six
  // are sent in an hour. One still waiting is not asked for again.
  const opened = React.useId();
  const sent = useQuery<unknown, AppError>({
    queryKey: ["phone-code", opened],
    queryFn: async () => {
      try {
        return (await send()) ?? null;
      } catch (refused) {
        // Verified or removed meanwhile, in another tab: the page is behind.
        tools.refresh();
        throw refused;
      }
    },
    enabled: profile !== undefined && !provesPresent(profile),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const { words } = usePage().reading;
  return (
    <CodeDialog
      id="phoneVerify"
      number={profile?.phone ?? undefined}
      until={profile?.pendingPhoneExpiresAt}
      failure={
        sent.error ? (
          <Alert variant="danger" title={words("phone.not-sent")} message={sent.error.message} />
        ) : error && !profile ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : null
      }
      waiting={sent.isLoading}
      resend={send}
      gives="phone"
      onClose={onClose}
    />
  );
}

function CodeDialog({
  id,
  number,
  until,
  failure,
  waiting = false,
  resend,
  gives,
  onClose,
}: {
  id: "phoneCode" | "phoneVerify";
  number: string | undefined;
  until: string | null | undefined;
  failure: React.ReactNode;
  waiting?: boolean;
  resend: () => Promise<unknown>;
  /** The dialog that is the way out. */
  gives: "cancelPhone" | "phone";
  onClose: () => void;
}) {
  const { config, perform, reading, t, tools } = usePage();
  const { locale, words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [busy, setBusy] = React.useState(false);
  const dialog = config.dialogs[id]!;

  const again = async () => {
    setBusy(true);
    try {
      await resend();
      toast({ title: words("phone.code-sent"), variant: "success" });
    } catch (error) {
      if (!isAppError(error)) throw error;
      toast({ title: error.message, variant: "error", requestId: error.requestId });
    } finally {
      setBusy(false);
    }
  };
  const confirm = async (code: string) => {
    const { outcome } = (await perform(confirmMyPhoneChange, {
      body: { code } satisfies Body<"confirmMyPhoneChange">,
    })) as Answer<"confirmMyPhoneChange">;
    onClose();
    if (outcome === "changed") return;
    tools.open("phoneNotChanged", outcome);
    // Answered, and nothing was changed: the form must not say that it was.
    throw {
      code: TRANSPORT_ERROR.UNKNOWN,
      message: words(`phone.${outcome}`),
      status: 0,
    } satisfies AppError;
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading
        dialog={dialog}
        values={{
          phone: number ? isolated(number) : "…",
          until: until ? formatDateTime(until, { locale }) : "…",
        }}
      />
      <ModalBody scroll className="flex flex-col gap-5">
        {failure ??
          (number === undefined || waiting ? (
            <SkeletonText lines={2} />
          ) : (
            <>
              <PageForm
                groups={[{ id: "code", fields: dialog.fields ?? [] }]}
                bindings={CODE}
                submitLabel={t(dialog.confirm.label)}
                successMessage={t(dialog.toast!)}
                cancel={
                  <Button type="button" variant="outline" onClick={onClose}>
                    {tPages("close")}
                  </Button>
                }
                onSubmit={({ code }) => confirm(toLatinDigits(String(code)).trim())}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  loading={busy}
                  disabled={busy}
                  onClick={() => void again()}
                >
                  {words("phone.new-code")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    onClose();
                    tools.open(gives);
                  }}
                >
                  {words(gives === "phone" ? "phone.another" : "phone.cancel")}
                </Button>
              </div>
            </>
          ))}
      </ModalBody>
    </Modal>
  );
}

/** Why the number is as it was, and the way on. */
export function PhoneNotChangedDialog({ record, onClose }: CustomDialogProps) {
  const { config, reading, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const why: Exclude<Outcome, "changed"> = record === "expired" ? "expired" : "unavailable";
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.phoneNotChanged!} />
      <ModalBody>
        <Alert
          variant="warning"
          title={words(`phone.${why}`)}
          message={words(`phone.${why}-body`)}
        />
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
        <Button
          type="button"
          onClick={() => {
            onClose();
            tools.open("phone");
          }}
        >
          {words(why === "expired" ? "phone.new-code" : "phone.another")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
