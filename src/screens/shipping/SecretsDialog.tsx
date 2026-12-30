"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CheckboxGroup } from "@/components/ui/checkbox-group";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { PasswordInput } from "@/components/ui/password-input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { updateShippingCarrier } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import { useProvider } from "./lists";
import type { Carrier } from "./shipping";

/**
 * The secrets of a carrier: one field for each its provider asks for or that is set.
 * What is left empty is not sent and stays; what is taken away is sent as `null`.
 */
export function SecretsDialog({ record, onClose }: CustomDialogProps) {
  const { credentialFields: held, id, providerKey } = record as Carrier;
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [typed, setTyped] = React.useState<Record<string, string>>({});
  const [removed, setRemoved] = React.useState<readonly string[]>([]);
  const [name, setName] = React.useState("");
  const [value, setValue] = React.useState("");
  const [failure, setFailure] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const dialog = config.dialogs.secrets!;
  // What the provider asks for, and anything held that it no longer names. One
  // that says nothing of its secrets takes them by a name typed here.
  const { provider, loading } = useProvider(providerKey);
  const declared = provider?.credentialFields ?? null;
  const fields = [
    ...(declared ?? []),
    ...held
      .filter((key) => !declared?.some((one) => one.key === key))
      .map((key) => ({ key, label: key, required: false })),
  ];
  const isHeld = (key: string) => held.includes(key);

  const save = async () => {
    if ((name.trim() === "") !== (value === "")) return setFailure(words("secret-pair"));
    const credentials: Record<string, string | null> = {
      ...Object.fromEntries(Object.entries(typed).filter(([, secret]) => secret !== "")),
      ...(name.trim() ? { [name.trim()]: value } : {}),
      ...Object.fromEntries(removed.map((one) => [one, null])),
    };
    if (Object.keys(credentials).length === 0) return setFailure(words("nothing-to-save"));
    setSaving(true);
    setFailure(null);
    try {
      const body: Body<"updateShippingCarrier"> = { credentials };
      await perform(updateShippingCarrier, { params: { id }, body });
      toast({ title: t(dialog.toast!), variant: "success" });
      onClose();
    } catch (error) {
      setFailure(isAppError(error) ? error.message : tPages("not-saved-body"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll>
        <form
          id="secrets"
          noValidate
          autoComplete="off"
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!saving) void save();
          }}
        >
          <Note tone="info">{t("dialogs.secrets.callout.body")}</Note>
          {failure !== null && (
            <div role="alert">
              <Alert variant="danger" title={tPages("not-saved")} message={failure} />
            </div>
          )}
          {fields.map(({ key, label, required }) => (
            <FormField
              key={key}
              label={label}
              description={isHeld(key) ? words("keep-secret") : undefined}
              required={required && !isHeld(key)}
            >
              <PasswordInput
                dir="ltr"
                autoComplete="new-password"
                value={typed[key] ?? ""}
                disabled={saving || removed.includes(key)}
                onChange={({ target }) => setTyped((now) => ({ ...now, [key]: target.value }))}
              />
            </FormField>
          ))}
          {loading && <Skeleton className="h-11 w-full" />}
          {declared === null && !loading && (
            <>
              <FormField label={words("new-secret-name")}>
                <Input
                  dir="ltr"
                  autoComplete="off"
                  spellCheck={false}
                  value={name}
                  disabled={saving}
                  onChange={(event) => setName(event.target.value)}
                />
              </FormField>
              <FormField label={words("new-secret-value")}>
                <PasswordInput
                  dir="ltr"
                  autoComplete="new-password"
                  value={value}
                  disabled={saving}
                  onChange={(event) => setValue(event.target.value)}
                />
              </FormField>
            </>
          )}
          {held.length > 0 && (
            <CheckboxGroup
              legend={words("remove-secrets")}
              disabled={saving}
              options={held.map((key) => ({
                value: key,
                label: fields.find((one) => one.key === key)?.label ?? key,
              }))}
              value={[...removed]}
              onValueChange={setRemoved}
            />
          )}
        </form>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          {tPages("cancel")}
        </Button>
        <Button type="submit" form="secrets" loading={saving}>
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
