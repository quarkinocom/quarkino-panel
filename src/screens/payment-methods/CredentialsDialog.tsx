"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { updatePaymentMethod } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { describedFields } from "@/lib/pages/described-fields";
import { registerPageFields } from "@/lib/pages/fields";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import type { Method } from "./gateway";
import { gatewayConfig, Group } from "./gateway-field";
import { useProviders } from "./providers";

// Its boxes are the page's own controls, which a record page has not loaded.
registerPageFields();

/**
 * One box for each credential the method's provider declares, by the server's
 * own words for it, each saying whether one is held. Only what is typed is
 * sent, and a stored value is never read back, so an empty box keeps what is
 * there. A provider that declares nothing is asked for the names the method
 * already stores.
 */
export function CredentialsDialog({ record, onClose }: CustomDialogProps) {
  const method = record as Method;
  const { config, perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const read = useProviders(config);
  const [typed, setTyped] = React.useState<Record<string, string>>({});
  const filled = Object.fromEntries(Object.entries(typed).filter(([, value]) => value !== ""));

  const declared = gatewayConfig(read, reading, method, {});
  const stored = method.credentialFields ?? [];
  const fields =
    declared.state === "ready" && declared.declaresCredentials
      ? declared.credentials
      : describedFields(
          stored.map((name) => ({ name, kind: "secret" as const })),
          {
            label: ({ name }) => name,
            help: () => reading.words("credential-set"),
            kept: reading.words("credential-kept"),
          },
          { holds: () => true },
        );

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      icon={<PageIcon name="key" className="size-6" />}
      title={t("dialogs.credentials.title")}
      description={
        <>
          {reading.words("credentials-intro")}
          <span className="text-foreground mt-3 block">
            {t("dialogs.credentials.callout.body")}
          </span>
        </>
      }
      confirmLabel={t("dialogs.credentials.confirm.label")}
      cancelLabel={tPages("cancel")}
      disabled={Object.keys(filled).length === 0}
      onConfirm={async () => {
        const body: Body<"updatePaymentMethod"> = { credentials: filled };
        await perform(updatePaymentMethod, { params: { id: method.id }, body });
        toast({ title: t("dialogs.credentials.toast"), variant: "success" });
      }}
    >
      {read.loading ? (
        <Skeleton className="h-24 w-full" />
      ) : fields.length === 0 ? (
        <p className="text-theme-sm text-foreground-muted">{reading.words("credentials-empty")}</p>
      ) : (
        <Group
          legend={reading.words("gateway-credentials")}
          fields={fields}
          values={typed}
          shown={() => false}
          onTouch={() => {}}
          onPut={(key, next) => setTyped({ ...typed, [key]: typeof next === "string" ? next : "" })}
          path="credentials"
        />
      )}
    </ConfirmDialog>
  );
}
