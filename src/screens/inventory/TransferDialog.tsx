"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { SkeletonText } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  createStockLocation,
  listProductUnitLocations,
  transferProductUnitStock,
} from "@/lib/api/generated/quarkino-operations";
import { useUnsavedWork } from "@/lib/api/react/unsaved-work";
import type { Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { useProductTitle } from "./ProductName";
import { placeName, placesOf, unitName, type Listed, type Place, type Unit } from "./stock";

/** The contract's own bounds. */
const MOST = 1_000_000;
const NOTE = 500;

/** The server read it and said no. A 408 is a wait that ran out, which says nothing. */
const wasRefused = (error: unknown) =>
  isAppError(error) && error.status >= 400 && error.status < 500 && error.status !== 408;

interface Problems {
  from?: string;
  to?: string;
  quantity?: string;
}

/**
 * One unit's stock, moved from one location to another. The unit's total does
 * not change: one location gives and the other takes, in one write.
 *
 * What each location holds is read first, so only one that has some can give,
 * and no more than it has is offered. Each attempt carries a key, so the same
 * move sent again after no answer is made once.
 */
function Transfer({
  id,
  unit,
  leaving,
  onClose,
}: {
  id: "transfer" | "transferFrom";
  unit: Unit | Listed;
  /** The location the stock leaves, where the page is about one. */
  leaving?: string;
  onClose: () => void;
}) {
  const { config, offered, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const product = useProductTitle();
  const mayList = offered(listProductUnitLocations);
  const { record: places, error, refetch } = useRecord(mayList ? placesOf(unit.id) : undefined);

  const [fromChosen, setFrom] = React.useState<string | null>(null);
  const [toChosen, setTo] = React.useState<string | null>(null);
  const [quantity, setQuantity] = React.useState<number | null>(null);
  const [note, setNote] = React.useState("");
  const [problems, setProblems] = React.useState<Problems>({});
  const [failure, setFailure] = React.useState<string | null>(null);
  const [silent, setSilent] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  useUnsavedWork(quantity !== null || note !== "");

  const dialog = config.dialogs[id]!;
  const at = `dialogs.${id}.fields`;
  const name = unitName(unit, reading, "product" in unit ? unit.product?.title : product);
  const all = places ?? [];
  const givers = all.filter((place) =>
    leaving ? place.id === leaving : place.quantity > 0 || place.id === fromChosen,
  );
  const from = all.find((place) => place.id === (fromChosen ?? givers[0]?.id));
  // Nothing is moved into a retired one, nor into the one it leaves.
  const takers = all.filter((place) => place.retiredAt === null && place.id !== from?.id);
  const to = takers.find((place) => place.id === (toChosen ?? takers[0]?.id));
  const holds = (place: Place) =>
    words("location-holds", { name: placeName(place, reading), count: place.quantity });

  const send = async () => {
    const enough =
      quantity !== null && Number.isInteger(quantity) && quantity > 0 && quantity <= MOST;
    const found: Problems = {
      ...(from ? {} : { from: words("needed") }),
      ...(to ? {} : { to: words("needed") }),
      ...(!enough
        ? { quantity: words("whole") }
        : from && quantity > from.quantity
          ? { quantity: words("transfer-short", { count: from.quantity }) }
          : {}),
    };
    setProblems(found);
    setFailure(null);
    if (Object.keys(found).length > 0 || !from || !to || !enough) return;
    setSending(true);
    try {
      await perform(transferProductUnitStock, {
        body: {
          productUnitId: unit.id,
          fromLocationId: from.id,
          toLocationId: to.id,
          quantity,
          ...(note.trim() && { note: note.trim() }),
        } satisfies Body<"transferProductUnitStock">,
      });
      toast({
        title: t(dialog.toast!, {
          count: quantity,
          total: all.reduce((sum, place) => sum + place.quantity, 0),
        }),
        variant: "success",
      });
      onClose();
    } catch (refusal) {
      setSilent(!wasRefused(refusal));
      if (!isAppError(refusal)) return setFailure(tPages("not-saved-body"));
      const { fields = {}, key, message } = refusal;
      const placed: Problems = {
        ...(fields.quantity ? { quantity: fields.quantity } : {}),
        ...(fields.toLocationId ? { to: fields.toLocationId } : {}),
        // One was retired, or is not there any more: what there is now is read again.
        ...(key === "inventory.location_retired" || key === "inventory.location_not_found"
          ? { to: message }
          : {}),
      };
      setProblems(placed);
      if (placed.to) setTo("");
      if (Object.keys(placed).length === 0) setFailure(message);
      void refetch();
    } finally {
      setSending(false);
    }
  };

  const instead = !mayList ? (
    <Note tone="info">{words("locations-hidden")}</Note>
  ) : !places ? (
    error ? (
      <ReadFailure error={error} onRetry={() => void refetch()} />
    ) : (
      <SkeletonText lines={4} />
    )
  ) : all.length === 0 ? (
    <Note tone="info">{words("no-locations")}</Note>
  ) : all.length === 1 ? (
    <Note tone="info">{words("one-location")}</Note>
  ) : givers.length === 0 ? (
    <Note tone="info">{words("nothing-to-move")}</Note>
  ) : null;

  const giver = leaving ? from : undefined;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} values={{ name: leaving ? (giver?.name ?? "") : name }} />
      <ModalBody scroll className="flex flex-col gap-5">
        {instead ?? (
          <form
            id="transfer"
            noValidate
            className="flex flex-col gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (!sending) void send();
            }}
          >
            {failure !== null && (
              <div role="alert">
                <Alert variant="danger" title={tPages("not-saved")} message={failure} />
              </div>
            )}
            {silent && (
              <div role="alert">
                <Note tone="warning">{words("transfer-unanswered")}</Note>
              </div>
            )}
            {leaving ? (
              <div className="flex flex-col gap-1">
                <p className="text-foreground font-medium">
                  <bdi>{name}</bdi>
                </p>
                {from && (
                  <p className="text-theme-sm text-foreground-muted">
                    {t(`${at}.unit.help`, { count: from.quantity })}
                  </p>
                )}
              </div>
            ) : (
              <FormField label={t(`${at}.from.label`)} error={problems.from} required>
                <NativeSelect
                  value={from?.id ?? ""}
                  disabled={sending}
                  onChange={(event) => setFrom(event.target.value)}
                >
                  {givers.map((place) => (
                    <option key={place.id} value={place.id}>
                      {holds(place)}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
            )}
            <FormField label={t(`${at}.to.label`)} error={problems.to} required>
              <NativeSelect
                value={to?.id ?? ""}
                disabled={sending}
                onChange={(event) => setTo(event.target.value)}
              >
                {!to && <option value="">{words("choose-location")}</option>}
                {takers.map((place) => (
                  <option key={place.id} value={place.id}>
                    {holds(place)}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            <FormField
              label={t(`${at}.qty.label`)}
              description={from && t(`${at}.qty.help`, { count: from.quantity })}
              error={problems.quantity}
              required
            >
              <NumberInput
                value={quantity}
                onChange={setQuantity}
                min={1}
                max={MOST}
                disabled={sending}
              />
            </FormField>
            {id === "transfer" && (
              <FormField label={t(`${at}.note.label`)}>
                <Textarea
                  value={note}
                  maxLength={NOTE}
                  disabled={sending}
                  onChange={(event) => setNote(event.target.value)}
                />
              </FormField>
            )}
          </form>
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("cancel")}
        </Button>
        {!instead && (
          <Button type="submit" form="transfer" loading={sending}>
            {t(dialog.confirm.label)}
          </Button>
        )}
        {all.length === 1 && offered(createStockLocation) && (
          <Button type="button" onClick={() => tools.open("locationNew")}>
            {t("dialogs.locationNew.title")}
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}

export function TransferDialog({ record, onClose }: CustomDialogProps) {
  return <Transfer id="transfer" unit={record as Unit | Listed} onClose={onClose} />;
}

/** From the list of what one location holds: the unit and the source are known. */
export function TransferFromDialog({ record, onClose }: CustomDialogProps) {
  const { params } = usePage();
  return (
    <Transfer id="transferFrom" unit={record as Listed} leaving={params.id} onClose={onClose} />
  );
}
