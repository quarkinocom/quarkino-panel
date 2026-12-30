"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CheckboxGroup } from "@/components/ui/checkbox-group";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { setFeatures } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { everyFeature, type Feature } from "./features";

/** The features a refusal names: the ones that need it, or the ones it needs. */
const inTheWay = (details: unknown): string[] => {
  const { dependents, dependencies } = (details ?? {}) as Record<string, unknown>;
  const named = dependents ?? dependencies;
  return Array.isArray(named) ? named.map(String) : [];
};

/**
 * Several features at once. The server puts them in order, and answers 200 even
 * when it refused some: those stay ticked here as they were asked for, named.
 */
export function BulkDialog({ onClose }: CustomDialogProps) {
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const { record: features, error, refetch } = useRecord<readonly Feature[]>(everyFeature);
  const [asked, setAsked] = React.useState<Readonly<Record<string, boolean>>>({});
  const [refused, setRefused] = React.useState<Answer<"setFeatures">["results"]>([]);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const dialog = config.dialogs.bulk!;
  const own = (features ?? []).filter(({ core }) => !core);
  const changes = Object.fromEntries(
    own.flatMap(({ key, enabled }) => {
      const next = asked[key];
      return next === undefined || next === enabled ? [] : [[key, next] as const];
    }),
  );
  const count = Object.keys(changes).length;
  const nameOf = (key: string) => features?.find((one) => one.key === key)?.label ?? key;

  const send = async () => {
    setSaving(true);
    setFailure(null);
    setRefused([]);
    try {
      const answer = (await perform(setFeatures, {
        body: { features: changes } satisfies Body<"setFeatures">,
      })) as Answer<"setFeatures">;
      if (answer.failed > 0) {
        setRefused(answer.results.filter(({ ok }) => !ok));
        return;
      }
      toast({ title: t(dialog.toast!), variant: "success" });
      onClose();
    } catch (error) {
      setFailure(isAppError(error) ? error.message : tPages("not-saved-body"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} layout="sections" size="lg">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll className="flex flex-col gap-5">
        {dialog.callout && <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>}
        {failure !== null && (
          <div role="alert">
            <Alert variant="danger" title={tPages("not-saved")} message={failure} />
          </div>
        )}
        {refused.length > 0 && (
          <div role="alert">
            <Alert
              variant="warning"
              title={words("partial")}
              message={
                <>
                  <p>{words("partial-body")}</p>
                  <ul className="mt-2 list-disc ps-5">
                    {refused.map(({ key, error: reason, details }) => {
                      const others = inTheWay(details);
                      return (
                        <li key={key}>
                          <bdi className="font-medium">{nameOf(key)}</bdi>
                          {reason && <p dir="auto">{reason}</p>}
                          {others.length > 0 && (
                            <p>
                              <bdi>
                                {new Intl.ListFormat(reading.locale).format(others.map(nameOf))}
                              </bdi>
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </>
              }
            />
          </div>
        )}
        {features ? (
          <CheckboxGroup
            legend={words("boxes")}
            disabled={saving}
            options={own.map(({ key, label, description }) => ({
              value: key,
              label,
              description,
            }))}
            value={own.filter(({ key, enabled }) => asked[key] ?? enabled).map(({ key }) => key)}
            onValueChange={(next) =>
              setAsked(Object.fromEntries(own.map(({ key }) => [key, next.includes(key)])))
            }
          />
        ) : error ? (
          <ReadFailure error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonText lines={6} />
        )}
      </ModalBody>
      <ModalFooter>
        <p role="status" className="text-theme-sm text-foreground-muted me-auto">
          {words("count", { count })}
        </p>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          {tPages("cancel")}
        </Button>
        <Button
          type="button"
          onClick={() => void send()}
          disabled={count === 0 || saving}
          loading={saving}
        >
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
