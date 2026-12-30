"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { NumberInput } from "@/components/ui/number-input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { mintRulebookCoupons } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { PageIcon } from "@/lib/pages/icons";
import { usePage } from "@/lib/pages/PageProvider";

import { codesIn, makeCodes, MOST_CODES, writtenTwice } from "./codes";
import type { Rulebook } from "./promotions";

const AT_FIRST = 10;

/**
 * Codes for one promotion, made here and seen before they are sent. All of them
 * are made or none, so a second press after a lost answer is refused, never doubled.
 */
export function MintDialog({ record, onClose }: CustomDialogProps) {
  const { id, name } = record as Rulebook;
  const { perform, reading, t } = usePage();
  const tPages = useTranslations("pages");
  const toast = useToast();
  const [prefix, setPrefix] = React.useState("");
  const [count, setCount] = React.useState<number | null>(AT_FIRST);
  const [typed, setTyped] = React.useState(() => makeCodes("", AT_FIRST).join("\n"));
  const [description, setDescription] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);

  const generate = (nextPrefix: string, nextCount: number | null) =>
    setTyped(makeCodes(nextPrefix.trim().toUpperCase(), nextCount ?? 0).join("\n"));
  const codes = codesIn(typed);
  const twice = writtenTwice(codes);
  const wrong = twice
    ? reading.words("mint-twice", twice)
    : codes.length < 1 || codes.length > MOST_CODES
      ? reading.words("mint-count")
      : null;

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      icon={<PageIcon name="ticket" className="size-6" />}
      title={t("dialogs.mint.title", { name })}
      description={t("dialogs.mint.callout.body")}
      confirmLabel={t("dialogs.mint.confirm.label", { count: codes.length })}
      cancelLabel={tPages("cancel")}
      disabled={wrong !== null}
      onConfirm={async () => {
        await perform(mintRulebookCoupons, {
          params: { id },
          body: {
            codes,
            isActive,
            ...(description.trim() && { description: description.trim() }),
          } satisfies Body<"mintRulebookCoupons">,
        });
        toast({ title: t("dialogs.mint.toast", { count: codes.length }), variant: "success" });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t("dialogs.mint.fields.prefix.label")}>
          <Input
            dir="ltr"
            value={prefix}
            maxLength={40}
            onChange={({ target }) => {
              setPrefix(target.value);
              generate(target.value, count);
            }}
          />
        </FormField>
        <FormField
          label={t("dialogs.mint.fields.count.label")}
          description={t("dialogs.mint.fields.count.help")}
        >
          <NumberInput
            value={count}
            min={1}
            max={MOST_CODES}
            onChange={(next) => {
              setCount(next);
              generate(prefix, next);
            }}
          />
        </FormField>
      </div>
      <FormField label={t("dialogs.mint.fields.codes.label")} error={wrong}>
        <Textarea
          dir="ltr"
          rows={6}
          value={typed}
          onChange={({ target }) => setTyped(target.value)}
        />
      </FormField>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => generate(prefix, count)}
      >
        {reading.words("mint-generate")}
      </Button>
      <FormField label={t("dialogs.mint.fields.desc.label")}>
        <Input
          value={description}
          maxLength={500}
          onChange={({ target }) => setDescription(target.value)}
        />
      </FormField>
      <FormField label={t("dialogs.mint.fields.on.label")} orientation="horizontal">
        <Switch checked={isActive} onCheckedChange={setIsActive} />
      </FormField>
    </ConfirmDialog>
  );
}
