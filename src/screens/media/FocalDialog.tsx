"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { NumberInput } from "@/components/ui/number-input";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { setMediaFocalPoint } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { sizeAddress } from "@/lib/media/policy";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { Asset } from "./media";

type Point = NonNullable<Asset["focalPoint"]>;
type Typed = Record<keyof Point, number | null>;

const AXES = ["x", "y"] as const;
const CENTRE: Point = { x: 0.5, y: 0.5 };

/** Two digits are finer than an eye, and what is shown is what is sent. */
const fraction = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;

/** Where the subject of a picture is: pressed on the picture, or typed. */
export function FocalDialog({ record, onClose }: CustomDialogProps) {
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const asset = record as Asset;
  const [point, setPoint] = React.useState<Typed>(asset.focalPoint ?? CENTRE);
  const [failure, setFailure] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  // A picture the browser could not draw has no box to point into: a click on
  // what is left of it lands on an edge and moves the point to a corner.
  const [unseen, setUnseen] = React.useState(false);
  const dialog = config.dialogs.focal!;
  const ready = point.x !== null && point.y !== null;

  const save = async (focalPoint: Point | null, said: string) => {
    setSaving(true);
    setFailure(null);
    try {
      await perform(setMediaFocalPoint, {
        params: { id: asset.id },
        body: { focalPoint } satisfies Body<"setMediaFocalPoint">,
      });
      toast({ title: said, variant: "success" });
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
      <ModalBody scroll className="flex flex-col gap-5">
        {failure !== null && (
          <div role="alert">
            <Alert variant="danger" title={tPages("not-saved")} message={failure} />
          </div>
        )}
        {unseen && <p className="text-theme-sm text-foreground-muted">{words("preview-failed")}</p>}
        {/* A picture is not mirrored in Persian: its left is at 0 in both directions. */}
        <div dir="ltr" className={unseen ? "hidden" : "flex justify-center"}>
          {/* The fields below are the way in for a keyboard, so this is not a stop of its own. */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            disabled={saving}
            onClick={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              if (box.width === 0 || box.height === 0) return;
              setPoint({
                x: fraction((event.clientX - box.left) / box.width),
                y: fraction((event.clientY - box.top) / box.height),
              });
            }}
            className="relative inline-block cursor-crosshair"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- the backend's own address */}
            <img
              src={sizeAddress(asset, "full") ?? undefined}
              alt=""
              onError={() => setUnseen(true)}
              className="rounded-item max-h-80 max-w-full"
            />
            {ready && (
              <span
                style={{
                  insetInlineStart: `${point.x! * 100}%`,
                  insetBlockStart: `${point.y! * 100}%`,
                }}
                className="border-surface bg-primary shadow-theme-md rounded-mark absolute -ms-2 -mt-2 size-4 border-2"
              />
            )}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {(dialog.fields ?? []).map(({ id, label, help }) => {
            const axis = AXES.find((one) => one === id);
            return (
              axis && (
                <FormField key={id} label={t(label)} description={help && t(help)}>
                  <NumberInput
                    value={point[axis]}
                    min={0}
                    max={1}
                    step={0.05}
                    disabled={saving}
                    onChange={(value) =>
                      setPoint((current) => ({
                        ...current,
                        [axis]: value === null ? null : fraction(value),
                      }))
                    }
                  />
                </FormField>
              )
            );
          })}
        </div>
        {dialog.callout && <Note tone={dialog.callout.tone}>{t(dialog.callout.body)}</Note>}
      </ModalBody>
      <ModalFooter>
        {asset.focalPoint && (
          <Button
            type="button"
            variant="ghost"
            disabled={saving}
            onClick={() => void save(null, words("focus-cleared"))}
          >
            {words("clear-focus")}
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          {tPages("cancel")}
        </Button>
        <Button
          type="button"
          disabled={!ready || saving}
          loading={saving}
          onClick={() => void save({ x: point.x!, y: point.y! }, t(dialog.toast!))}
        >
          {t(dialog.confirm.label)}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
