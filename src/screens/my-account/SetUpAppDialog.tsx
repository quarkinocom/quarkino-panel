"use client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Modal, ModalBody } from "@/components/ui/modal";
import { QrCode } from "@/components/ui/qr-code";
import { SkeletonText } from "@/components/ui/skeleton";
import type { AppError } from "@/lib/api/app-error";
import { encodeQr } from "@/lib/qr";
import { beginMyTwoFactorSetup, enableMyTwoFactor } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { PageForm } from "@/lib/pages/lazy-page-form";
import { usePage } from "@/lib/pages/PageProvider";

import { APP_CODE, APP_CODE_BINDING } from "./app-code";

/** A new key, and the code that proves the app has it. */
export function SetUpAppDialog({ onClose }: CustomDialogProps) {
  const { config, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const dialog = config.dialogs.totpSetup!;

  // A query and not an effect: asking twice makes two keys, and only the
  // second would work. Never kept, because it is a secret.
  const opened = React.useId();
  const setup = useQuery<Answer<"beginMyTwoFactorSetup">, AppError>({
    queryKey: ["two-factor-setup", opened],
    queryFn: () => perform(beginMyTwoFactorSetup) as Promise<Answer<"beginMyTwoFactorSetup">>,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  // Most setup addresses fit a code; one that does not is still typed in.
  const uri = setup.data?.otpauthUri;
  const scannable = React.useMemo(() => uri !== undefined && encodeQr(uri) !== null, [uri]);

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        {dialog.callout && <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>}
        {setup.isPending && <SkeletonText lines={3} />}
        {setup.error && <ReadFailure error={setup.error} onRetry={() => void setup.refetch()} />}
        {setup.data && (
          <>
            {scannable && (
              <figure className="flex flex-col items-center gap-2">
                <div className="border-border rounded-panel border p-3">
                  <QrCode value={setup.data.otpauthUri} label={words("qr-label")} />
                </div>
                <figcaption className="text-theme-sm text-foreground-muted text-center">
                  {words("scan-caption")}
                </figcaption>
              </figure>
            )}
            <div className="flex flex-col gap-3">
              <p className="text-theme-sm text-foreground">
                {scannable ? words("or-type") : words("scan-or-type")}
              </p>
              <div className="border-border bg-surface-sunken rounded-panel flex min-w-0 items-center gap-2 border p-3">
                <code
                  dir="ltr"
                  translate="no"
                  aria-label={words("setup-key")}
                  className="text-theme-sm text-foreground min-w-0 flex-1 font-mono wrap-anywhere"
                >
                  {setup.data.secret}
                </code>
                <CopyButton size="sm" value={setup.data.secret} copiedLabel={words("copied")}>
                  {words("copy")}
                </CopyButton>
              </div>
              <Button asChild size="sm" variant="outline" className="self-start">
                <a href={setup.data.otpauthUri}>{words("open-in-app")}</a>
              </Button>
            </div>
            <PageForm
              groups={APP_CODE}
              bindings={APP_CODE_BINDING}
              submitLabel={t(dialog.confirm.label)}
              successMessage={t(dialog.toast!)}
              cancel={
                <Button type="button" variant="outline" onClick={onClose}>
                  {tPages("cancel")}
                </Button>
              }
              onSubmit={async ({ code }) => {
                const { recoveryCodes } = (await perform(enableMyTwoFactor, {
                  body: { code } as Body<"enableMyTwoFactor">,
                })) as Answer<"enableMyTwoFactor">;
                onClose();
                tools.open("codes", recoveryCodes);
              }}
            />
          </>
        )}
      </ModalBody>
    </Modal>
  );
}
