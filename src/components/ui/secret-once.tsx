"use client";

import { Copy, KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CopyButton } from "@/components/ui/copy-button";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody, ModalFooter, ModalHeader, ModalMedallion } from "@/components/ui/modal";

export interface SecretOnceProps {
  /** The secret, present only while this is open. */
  secret: string | null;
  /** What was made — "API token created" — as the dialog's heading. */
  title: string;
  /** Called once the operator has said they stored it. */
  onDone: () => void;
}

/**
 * A secret the server shows exactly once: an API token, a bucket key.
 *
 * After this dialog the
 * value exists nowhere the operator can reach. So losing it by accident has to
 * be impossible rather than unlikely: **Escape and a click outside do nothing**
 * (`Modal`'s `dismissible={false}`), there is no close button, and the only
 * way out is saying it was stored. The acknowledgement is a box to tick, said
 * through `FormField` when it is skipped rather than by a button that will not
 * press.
 *
 * The value is never in a `title` or an `aria-label` — which is why this is not
 * `CopyableValue`, whose truncated text carries the whole value in a `title`.
 */
export function SecretOnce({ secret, title, onDone }: SecretOnceProps) {
  const t = useTranslations("ui.secret");
  const [stored, setStored] = React.useState(false);
  const [asked, setAsked] = React.useState(false);

  const done = () => {
    if (!stored) {
      setAsked(true);
      return;
    }
    setStored(false);
    setAsked(false);
    onDone();
  };

  return (
    <Modal isOpen={secret !== null} onClose={() => {}} dismissible={false} layout="sections">
      <ModalHeader
        medallion={
          <ModalMedallion tone="warning">
            <KeyRound aria-hidden="true" />
          </ModalMedallion>
        }
        title={title}
        description={t("once-description")}
      />
      <ModalBody className="flex flex-col gap-4">
        <div className="border-border bg-surface-sunken rounded-panel flex min-w-0 items-start gap-2 border p-3">
          <code
            dir="ltr"
            translate="no"
            className="text-theme-sm text-foreground min-w-0 flex-1 font-mono wrap-anywhere"
          >
            {secret}
          </code>
          {secret && (
            <CopyButton
              value={secret}
              size="icon"
              variant="ghost"
              aria-label={t("copy-once")}
              copiedLabel={t("copied")}
              className="shrink-0"
            >
              <Copy aria-hidden="true" className="size-4" />
            </CopyButton>
          )}
        </div>
        <FormField
          label={t("once-stored")}
          orientation="horizontal"
          error={asked && !stored ? t("once-required") : undefined}
        >
          <Checkbox checked={stored} onCheckedChange={(checked) => setStored(checked === true)} />
        </FormField>
      </ModalBody>
      <ModalFooter>
        <Button type="button" size="sm" onClick={done}>
          {t("done")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
