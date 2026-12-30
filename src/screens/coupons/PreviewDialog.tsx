"use client";
import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Button } from "@/components/ui/button";
import type { ComboboxOption } from "@/components/ui/combobox";
import { FactList } from "@/components/ui/fact-list";
import { FieldSet } from "@/components/ui/field-set";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { NumberInput } from "@/components/ui/number-input";
import { Switch } from "@/components/ui/switch";
import { isAppError, type AppError } from "@/lib/api/app-error";
import { previewCouponRulebook } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { majorToMinorUnits } from "@/lib/format";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage } from "@/lib/pages/PageProvider";

import type { Rulebook } from "./promotions";
import { DayAndTime, PickList } from "./rules-field";
import { usePickSources, useShopCurrency, type RefersTo } from "./sources";
import { whyNot } from "./why-not";

type Preview = Answer<"previewCouponRulebook">["preview"];
interface Line {
  price: number | null;
  quantity: number | null;
  collections: string[];
  brand: string | null;
}
const ONE_LINE: Line = { price: null, quantity: 1, collections: [], brand: null };

/**
 * The draft worked out on a cart and a buyer described here. Nothing is looked
 * up, written or counted, so it is asked as many times as there are questions.
 */
export function PreviewDialog({ record, onClose }: CustomDialogProps) {
  const { id, name } = record as Rulebook;
  const { config, perform, reading, t } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const shop = useShopCurrency();
  const sources = usePickSources();
  const [names, setNames] = React.useState<Record<string, string>>({});
  const learn = React.useCallback((refersTo: RefersTo, options: readonly ComboboxOption[]) => {
    setNames((known) => ({
      ...known,
      ...Object.fromEntries(options.map(({ label, value }) => [`${refersTo}:${value}`, label])),
    }));
  }, []);

  const [picked, setPicked] = React.useState<string | null>(null);
  const [at, setAt] = React.useState<string | null>(null);
  const [lines, setLines] = React.useState<Line[]>([ONE_LINE]);
  const [group, setGroup] = React.useState<string | null>(null);
  const [isVip, setIsVip] = React.useState(false);
  const [hasPriorOrders, setHasPriorOrders] = React.useState(false);
  const [inAudience, setInAudience] = React.useState(true);
  const [usedInAll, setUsedInAll] = React.useState<number | null>(0);
  const [usedByOne, setUsedByOne] = React.useState<number | null>(0);
  const [country, setCountry] = React.useState<string | null>(null);
  const [division, setDivision] = React.useState<string | null>(null);

  const [asking, setAsking] = React.useState(false);
  const [refused, setRefused] = React.useState<AppError | null>(null);
  const [answer, setAnswer] = React.useState<{ preview: Preview; currency: string } | null>(null);

  const currency = picked ?? shop.currency?.code ?? null;
  const known = {
    ...(shop.currency && { [`currency:${shop.currency.code}`]: shop.currency.name }),
    ...names,
  };
  const ready = currency !== null && lines.length > 0 && lines.every(({ price }) => price !== null);
  const pick = (
    refersTo: RefersTo,
    value: unknown,
    onChange: (next: unknown) => void,
    multiple = false,
  ) => (
    <PickList
      refersTo={refersTo}
      value={value}
      multiple={multiple}
      source={sources[refersTo]}
      names={known}
      learn={learn}
      onChange={onChange}
    />
  );
  const one = (set: (next: string | null) => void) => (next: unknown) =>
    set(typeof next === "string" && next ? next : null);
  const change = (index: number, next: Partial<Line>) =>
    setLines(lines.map((line, n) => (n === index ? { ...line, ...next } : line)));

  const ask = async () => {
    if (asking || !ready) return;
    setAsking(true);
    setRefused(null);
    try {
      const { preview } = (await perform(previewCouponRulebook, {
        params: { id },
        body: {
          currency,
          ...(at && { at }),
          lines: lines.map(({ brand, collections, price, quantity }) => ({
            unitPriceMinor: majorToMinorUnits(price ?? 0, currency),
            quantity: quantity ?? 1,
            ...(collections.length > 0 && { collectionIds: collections }),
            ...(brand && { brandId: brand }),
          })),
          customer: { isVip, ...(group && { groupKey: group }) },
          hasPriorOrders,
          inAudience,
          // A limit counts one code or the whole promotion; both are told the same here.
          globalRedemptions: usedInAll ?? 0,
          rulebookRedemptions: usedInAll ?? 0,
          customerRedemptions: usedByOne ?? 0,
          rulebookCustomerRedemptions: usedByOne ?? 0,
          ...(country && { destinationCountry: country }),
          ...(division && { destinationDivisionId: division }),
        } satisfies Body<"previewCouponRulebook">,
      })) as Answer<"previewCouponRulebook">;
      setAnswer({ preview, currency });
    } catch (error) {
      if (!isAppError(error)) throw error;
      setAnswer(null);
      setRefused(error);
    } finally {
      setAsking(false);
    }
  };

  const yesNo = (value: boolean) => words(value ? "try-yes" : "try-no");
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={config.dialogs.preview!} values={{ name }} />
      <ModalBody scroll className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t("dialogs.preview.fields.cur.label")} required>
            {pick("currency", currency, one(setPicked))}
          </FormField>
          <FormField
            label={t("dialogs.preview.fields.at.label")}
            description={t("dialogs.preview.fields.at.help")}
          >
            <DayAndTime value={at} onChange={setAt} timeLabel={words("try-time")} />
          </FormField>
        </div>
        <FieldSet legend={t("dialogs.preview.fields.lines.label")}>
          <ol className="flex flex-col gap-3">
            {lines.map((line, index) => (
              <li
                key={index}
                className="border-border rounded-panel flex flex-col gap-3 border p-3"
              >
                <div className="flex items-center gap-2">
                  <span className="text-theme-sm text-foreground flex-1 font-medium">
                    {words("try-line", { n: index + 1 })}
                  </span>
                  {lines.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={words("try-remove-line", { n: index + 1 })}
                      onClick={() => setLines(lines.filter((_, n) => n !== index))}
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label={words("try-price")} required>
                    <NumberInput
                      value={line.price}
                      min={0}
                      controls={false}
                      onChange={(price) => change(index, { price })}
                    />
                  </FormField>
                  <FormField label={words("try-qty")}>
                    <NumberInput
                      value={line.quantity}
                      min={1}
                      onChange={(quantity) => change(index, { quantity })}
                    />
                  </FormField>
                  <FormField label={words("try-collections")}>
                    {pick(
                      "collection",
                      line.collections,
                      (next) => change(index, { collections: Array.isArray(next) ? next : [] }),
                      true,
                    )}
                  </FormField>
                  <FormField label={words("try-brand")}>
                    {pick(
                      "brand",
                      line.brand,
                      one((brand) => change(index, { brand })),
                    )}
                  </FormField>
                </div>
              </li>
            ))}
          </ol>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => setLines([...lines, ONE_LINE])}
          >
            <Plus className="size-4" aria-hidden="true" />
            {t("dialogs.preview.fields.lines.add")}
          </Button>
        </FieldSet>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label={t("dialogs.preview.fields.grp.label")}
            description={words("try-no-group")}
          >
            {pick("customer_group", group, one(setGroup))}
          </FormField>
          <FormField label={words("try-country")}>
            {pick("country", country, one(setCountry))}
          </FormField>
          <FormField label={words("try-place")}>
            {pick("division", division, one(setDivision))}
          </FormField>
          <FormField label={words("try-used-all")}>
            <NumberInput value={usedInAll} min={0} onChange={setUsedInAll} />
          </FormField>
          <FormField label={words("try-used-one")}>
            <NumberInput value={usedByOne} min={0} onChange={setUsedByOne} />
          </FormField>
        </div>
        <FormField label={t("dialogs.preview.fields.vip.label")} orientation="horizontal">
          <Switch checked={isVip} onCheckedChange={setIsVip} />
        </FormField>
        <FormField label={t("dialogs.preview.fields.prior.label")} orientation="horizontal">
          <Switch checked={hasPriorOrders} onCheckedChange={setHasPriorOrders} />
        </FormField>
        <FormField label={t("dialogs.preview.fields.aud.label")} orientation="horizontal">
          <Switch checked={inAudience} onCheckedChange={setInAudience} />
        </FormField>
        {refused && (
          <div role="alert">
            <Note tone="danger">{refused.message}</Note>
          </div>
        )}
        <div aria-live="polite">
          {answer && (
            <Note tone={answer.preview.eligible ? "success" : "warning"}>
              <strong className="mb-2 block">{words("try-result")}</strong>
              {answer.preview.eligible ? null : (
                <span className="block">{whyNot(answer.preview, reading)}</span>
              )}
            </Note>
          )}
          {answer && (
            <FactList
              layout="aligned"
              items={[
                {
                  id: "eligible",
                  label: words("try-eligible"),
                  value: yesNo(answer.preview.eligible),
                  missingReason: tPages("not-set"),
                },
                {
                  id: "discount",
                  label: words("try-discount"),
                  value: reading.money(answer.preview.discountMinor, answer.currency),
                  missingReason: tPages("not-set"),
                },
                {
                  id: "free",
                  label: words("try-free"),
                  value: yesNo(answer.preview.freeShipping),
                  missingReason: tPages("not-set"),
                },
              ]}
            />
          )}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("close")}
        </Button>
        <Button type="button" loading={asking} disabled={!ready} onClick={() => void ask()}>
          {t("dialogs.preview.confirm.label")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
