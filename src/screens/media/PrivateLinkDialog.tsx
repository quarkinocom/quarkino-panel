"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { StatusChip } from "@/components/ui/status-chip";
import { useToast } from "@/components/ui/toast";
import { useCountdown } from "@/hooks/useNow";
import { isAppError, type AppError } from "@/lib/api/app-error";
import {
  getMedia,
  mintMediaPrivateLink,
  rescanMedia,
  uploadMedia,
} from "@/lib/api/generated/quarkino-operations";
import { useBackendAddress } from "@/lib/api/react/backend-address";
import { useApi } from "@/lib/api/react/hooks";
import { useStepUpRun } from "@/lib/api/react/step-up";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatCountdown, metaLine } from "@/lib/format";
import { isServed } from "@/lib/media/policy";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";
import { fillPath } from "@/lib/pages/schema";

import {
  blankTab,
  checkFailed,
  privateLinkHref,
  scanOf,
  scans,
  sizeOf,
  thisAsset,
  type Asset,
} from "./media";
import { useLibrary } from "./useLibrary";

const ORIGINAL = "original";
const CHECKING = "media.private_link_being_checked";
const WITHHELD = "media.private_link_withheld";

/**
 * Opens a private file through a link that lasts a few minutes, and shows the
 * link with the time it has left, to hand to somebody.
 *
 * The tab is opened inside the click, blank, or a browser takes a window opened
 * after the request for a pop-up and blocks it; it is cut off from this page and
 * pointed at the file when the link comes. The link lives in this dialog alone:
 * it is not cached, not put in a toast or a log, and goes when the dialog does.
 * What the tab then shows is the server's, a refusal too.
 */
export function PrivateLinkDialog({ record, onClose }: CustomDialogProps) {
  const { config, offered, reading, t, tools } = usePage();
  const { words, locale } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const api = useApi();
  const withStepUp = useStepUpRun();
  const backend = useBackendAddress();
  const [variant, setVariant] = React.useState(ORIGINAL);
  const [link, setLink] = React.useState<{ href: string; until: number } | null>(null);
  const [blocked, setBlocked] = React.useState(false);
  const [refused, setRefused] = React.useState<{ message: string; key?: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const left = useCountdown(link?.until ?? null);
  const dialog = config.dialogs.privateLink!;

  const checking = refused?.key === CHECKING;
  const withheld = refused?.key === WITHHELD;
  // The file as it is now: the page's own may be from before the scanner spoke.
  const opened = record as Asset;
  const { record: fresh } = useRecord<Asset>(
    (checking || withheld) && offered(getMedia)
      ? { ...thisAsset, params: () => ({ id: opened.id }) }
      : undefined,
  );
  const asset = fresh ?? opened;
  const known = useLibrary();

  // Nothing else is worth sending once the server has said why there is no link.
  const over = refused?.key !== undefined && !checking;
  const alive = link !== null && left !== 0;

  const open = async () => {
    setBlocked(false);
    if (alive) {
      window.open(link.href, "_blank", "noopener,noreferrer");
      return;
    }
    setRefused(null);
    setLink(null);
    // One the scanner holds back has no link: no tab is opened to be closed again.
    const wants = isServed(asset);
    let tab = wants ? blankTab() : null;
    let asked = false;
    setBusy(true);
    try {
      const made = await withStepUp(
        () =>
          api.request<Answer<"mintMediaPrivateLink">>({
            method: mintMediaPrivateLink.method,
            path: fillPath(mintMediaPrivateLink.path, { id: asset.id }),
            body: (variant === ORIGINAL ? {} : { variant }) satisfies Body<"mintMediaPrivateLink">,
          }),
        () => {
          // An empty tab in front of the panel would hide the question.
          tab?.close();
          asked = true;
        },
      );
      if (asked && wants) tab = blankTab();
      const href = privateLinkHref(made.url, backend, window.location.origin);
      if (!href) {
        tab?.close();
        setRefused({ message: words("private-unopenable") });
        return;
      }
      setLink({ href, until: Date.now() + made.expiresInSeconds * 1000 });
      if (tab) {
        tab.location.replace(href);
        toast({ title: t(dialog.toast!), variant: "success" });
      } else if (wants) setBlocked(true);
    } catch (error) {
      tab?.close();
      const said: Pick<AppError, "message" | "key"> = isAppError(error)
        ? error
        : { message: words("private-unopenable") };
      setRefused({ message: said.message, key: said.key });
    } finally {
      setBusy(false);
    }
  };

  const field = dialog.fields?.find(({ id }) => id === "variant");
  const scan = scanOf(asset, reading);
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name: asset.originalName }} />
      <ModalBody scroll className="flex flex-col gap-5">
        {refused && (
          <div role="alert">
            <Alert
              variant={checking ? "warning" : "danger"}
              title={words("link-none")}
              message={refused.message}
            />
          </div>
        )}
        {(checking || withheld) && scan && (
          <p className="text-theme-sm text-foreground flex items-center gap-2">
            {words("scan-label")}
            <StatusChip tone={scan.tone}>{scan.label}</StatusChip>
          </p>
        )}
        {field && !over && (
          <FormField label={t(field.label)} description={field.help && t(field.help)}>
            <NativeSelect
              value={variant}
              disabled={busy}
              onChange={(event) => {
                setVariant(event.target.value);
                setLink(null);
                setBlocked(false);
              }}
            >
              <option value={ORIGINAL}>{t(field.options![0]!.label)}</option>
              {Object.entries(asset.variants).map(([name, size]) => (
                <option key={name} value={name}>
                  {metaLine([name, sizeOf(size, reading)], { locale })}
                </option>
              ))}
            </NativeSelect>
          </FormField>
        )}
        {blocked && <Note tone="warning">{words("private-blocked")}</Note>}
        {link &&
          (alive ? (
            <div className="flex flex-col gap-3">
              <p className="text-theme-sm text-foreground font-medium">{words("link-ready")}</p>
              <p
                dir="ltr"
                className="bg-surface-sunken rounded-item text-theme-xs p-3 font-mono wrap-anywhere"
              >
                {link.href}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-theme-sm text-foreground-muted">
                  {words("link-left")}{" "}
                  <bdi className="text-foreground tabular-nums">
                    {formatCountdown(left ?? 0, { locale })}
                  </bdi>
                </p>
                <CopyButton
                  size="sm"
                  variant="outline"
                  value={link.href}
                  copiedLabel={words("link-copied")}
                >
                  {words("link-copy")}
                </CopyButton>
              </div>
            </div>
          ) : (
            <Note tone="info">{words("link-over")}</Note>
          ))}
        {dialog.callout && !over && (
          <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
        {withheld && offered(uploadMedia) && (
          <Button type="button" variant="outline" onClick={() => tools.open("upload")}>
            {words("upload-again")}
          </Button>
        )}
        {withheld && checkFailed(asset) && scans(known) && offered(rescanMedia) && (
          <Button type="button" onClick={() => tools.open("rescan", asset, asset.originalName)}>
            {words("check-again")}
          </Button>
        )}
        {!over && (
          <Button type="button" loading={busy} disabled={busy} onClick={() => void open()}>
            {checking ? words("link-retry") : t(dialog.confirm.label)}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
