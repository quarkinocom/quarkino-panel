"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import { getCouponRulebook, updateDivision } from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps, Refusal } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";
import { RefusalDialog } from "@/lib/pages/RefusalDialog";

import { config as coupons } from "../coupons/config";
import { isRetired, placeName, type Place } from "./places";

interface Promotion {
  id: string;
  name: string;
}

/** The promotions a refusal names. A shipping zone is named in its sentence alone. */
const promotionsIn = (details: unknown): Promotion[] => {
  const { promotions } = (details ?? {}) as { promotions?: unknown };
  return Array.isArray(promotions)
    ? promotions.filter(
        (one: Partial<Promotion> | null): one is Promotion =>
          typeof one?.id === "string" && typeof one.name === "string",
      )
    : [];
};

const promotionHref = (id: string) =>
  coupons.views.rulebook!.path.replace("[id]", encodeURIComponent(id));

/** Something published still names the place: where it does, and retiring it as the other way. */
export function DeleteRefusedDialog({ record, onClose }: CustomDialogProps) {
  const { error, record: place } = record as Refusal<Place>;
  const { config, offered, perform, reading, t } = usePage();
  const { words } = reading;
  const toast = useToast();
  const [saving, setSaving] = React.useState(false);
  const [failure, setFailure] = React.useState<string | null>(null);
  const dialog = config.dialogs.deleteRefused!;
  const promotions = promotionsIn(error.details);
  const retirable = offered(updateDivision) && !isRetired(place);

  const retire = async () => {
    setSaving(true);
    setFailure(null);
    try {
      await perform(updateDivision, {
        params: { id: place.id },
        body: { isActive: false } satisfies Body<"updateDivision">,
      });
      toast({ title: t(dialog.toast!), variant: "success" });
      onClose();
    } catch (refused) {
      if (!isAppError(refused)) throw refused;
      setFailure(refused.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <RefusalDialog
      dialog={dialog}
      values={{ name: placeName(place, words) }}
      error={error}
      onClose={onClose}
      action={
        retirable && (
          <Button type="button" loading={saving} disabled={saving} onClick={() => void retire()}>
            {t(dialog.confirm.label)}
          </Button>
        )
      }
    >
      {promotions.length > 0 && offered(getCouponRulebook) && (
        <section aria-label={words("open-promotions")} className="flex flex-col gap-2">
          <h3 className="text-theme-sm text-foreground font-medium">{words("open-promotions")}</h3>
          <ul className="flex flex-wrap gap-2">
            {promotions.map(({ id, name }) => (
              <li key={id}>
                <Button asChild size="sm" variant="outline">
                  <Link href={promotionHref(id)} aria-label={words("open-of", { name })}>
                    <bdi>{name}</bdi>
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {retirable && <p className="text-theme-sm text-foreground-muted">{t(dialog.body!)}</p>}
      {failure !== null && (
        <div role="alert">
          <Note tone="danger">{failure}</Note>
        </div>
      )}
    </RefusalDialog>
  );
}
