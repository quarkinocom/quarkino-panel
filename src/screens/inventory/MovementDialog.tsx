"use client";
import { useTranslations } from "next-intl";
import * as React from "react";

import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FactList } from "@/components/ui/fact-list";
import { FormField } from "@/components/ui/form-field";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/modal";
import { NativeSelect } from "@/components/ui/native-select";
import { NumberInput } from "@/components/ui/number-input";
import { NumberValue } from "@/components/ui/number-value";
import { SkeletonText } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { isAppError } from "@/lib/api/app-error";
import {
  listProductUnitLocations,
  recordProductUnitMovement,
} from "@/lib/api/generated/quarkino-operations";
import { useUnsavedWork } from "@/lib/api/react/unsaved-work";
import type { Answer, Body } from "@/lib/api/shapes";
import type { CustomDialogProps } from "@/lib/pages/binding";
import { ReadFailure } from "@/lib/pages/blocks";
import { PageIcon } from "@/lib/pages/icons";
import { DialogHeading, Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { useProductTitle } from "./ProductName";
import {
  activeReasons,
  everyKind,
  isOperators,
  kindName,
  placeName,
  placesOf,
  reasonName,
  unitName,
  type Kind,
  type Listed,
  type Reason,
  type Unit,
} from "./stock";

/** The contract's own bound, either way. */
const MOST = 1_000_000;

const isWhole = (amount: number | null): amount is number =>
  amount !== null && Number.isInteger(amount) && amount > 0 && amount <= MOST;

/** Refusals of the location named, which land on its field. */
const OF_THE_PLACE = new Set([
  "inventory.location_holds_less",
  "inventory.location_retired",
  "inventory.location_not_found",
]);

/** The server read it and said no. A 408 is a wait that ran out, which says nothing. */
const wasRefused = (status: number) => status >= 400 && status < 500 && status !== 408;

/**
 * One movement of one unit. The operator says how many and why, reads it back
 * with the unit and the place, and only then is it sent.
 *
 * Each attempt carries a key, and the same movement sent again keeps it, so the
 * server records it once however often it is asked. Where no answer came, the
 * operator may send it again: that is said, and it is safe.
 */
export function MovementDialog({ record, onClose }: CustomDialogProps) {
  const unit = record as Unit | Listed;
  const { config, offered, perform, reading, t, tools } = usePage();
  const { words } = reading;
  const tPages = useTranslations("pages");
  const toast = useToast();
  const reasons = useRecord<readonly Reason[]>(activeReasons);
  const kinds = useRecord<readonly Kind[]>(everyKind);
  const title = useProductTitle();
  const located = useRecord(offered(listProductUnitLocations) ? placesOf(unit.id) : undefined);
  const [placeChosen, setPlace] = React.useState<string | null>(null);
  const [placeProblem, setPlaceProblem] = React.useState<string | null>(null);

  const [reasonKey, setReasonKey] = React.useState("");
  const [chosenWay, setChosenWay] = React.useState("");
  const [amount, setAmount] = React.useState<number | null>(null);
  const [note, setNote] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [asking, setAsking] = React.useState(false);
  const [unanswered, setUnanswered] = React.useState(false);
  const sent = React.useRef(false);
  useUnsavedWork(amount !== null || note !== "");

  const dialog = config.dialogs.movement!;
  const at = "dialogs.movement.fields";
  const reason = reasons.record?.find(({ key }) => key === reasonKey);
  const sign = kinds.record?.find(({ key }) => key === reason?.kind)?.sign;
  const way = sign === "either" ? chosenWay : (sign ?? "");
  // Nothing arrives at a retired location, though what is still there may be taken out.
  const places = (located.record ?? []).filter(
    ({ quantity, retiredAt }) => retiredAt === null || (way === "out" && quantity > 0),
  );
  // With one there is nothing to ask, and with none known the server's default is used.
  const asksPlace = places.length > 1;
  const place = asksPlace
    ? places.find(({ id }) => id === (placeChosen ?? places[0]!.id))
    : undefined;
  const item = unitName(unit, reading, "product" in unit ? unit.product?.title : title);

  const send = async () => {
    // One press at a time: a second while the first is on its way is the same press.
    if (sent.current || !isWhole(amount)) return;
    sent.current = true;
    const body: Body<"recordProductUnitMovement"> = {
      reasonKey,
      quantity: way === "out" ? -amount : amount,
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(place ? { stockLocationId: place.id } : {}),
    };
    try {
      const answer = (await perform(recordProductUnitMovement, {
        params: { id: unit.id },
        body,
      })) as Answer<"recordProductUnitMovement">;
      toast({
        title: t("dialogs.movement.toast", { count: answer.unit.quantity }),
        variant: "success",
      });
      onClose();
    } catch (error) {
      // Refused, nothing was written and it may be put right and sent. Anything
      // else may have been written: sent again, it goes under the same key, and
      // the server answers with what became of the first.
      sent.current = false;
      if (isAppError(error) && error.key && OF_THE_PLACE.has(error.key)) {
        setPlaceProblem(error.fields?.stockLocationId ?? error.message);
        setAsking(false);
        void located.refetch();
        // Said on the field, back in the form.
        return;
      }
      if (!isAppError(error) || !wasRefused(error.status)) {
        setUnanswered(true);
        tools.refresh();
      }
      throw error;
    }
  };

  if (asking && reason && isWhole(amount)) {
    return (
      <ConfirmDialog
        open
        onOpenChange={(open) => {
          if (open) return;
          if (unanswered) onClose();
          else setAsking(false);
        }}
        icon={<PageIcon name={dialog.icon} className="size-6" />}
        title={words(way === "out" ? "take-title" : "add-title", { count: amount })}
        description={t("dialogs.movement.callout.body")}
        confirmLabel={t(dialog.confirm.label)}
        cancelLabel={unanswered ? words("close") : tPages("cancel")}
        onConfirm={send}
      >
        <FactList
          items={[
            { id: "item", label: words("move-item"), value: item },
            { id: "code", label: words("unit-code"), value: unit.code ?? undefined },
            {
              id: "place",
              label: words("move-place"),
              value: place ? placeName(place, reading) : words("default-place"),
            },
            { id: "reason", label: words("reason"), value: reasonName(reason) },
            { id: "now", label: words("move-now"), value: <NumberValue value={unit.quantity} /> },
          ].map((fact) => ({ ...fact, missingReason: tPages("not-set") }))}
        />
        {unanswered && (
          <div role="alert">
            <Note tone="warning">{words("no-answer")}</Note>
          </div>
        )}
      </ConfirmDialog>
    );
  }

  const failed = reasons.record ? kinds : reasons;
  // A location that cannot be read is not asked: the server's default is used.
  const finding = offered(listProductUnitLocations) && !located.record && !located.error;
  const meaning = kinds.record?.find(({ key }) => key === reason?.kind)?.meaning;
  return (
    <Modal isOpen onClose={onClose} layout="sections">
      <DialogHeading dialog={dialog} />
      <ModalBody scroll>
        {reasons.record && kinds.record && !finding ? (
          <form
            id="movement"
            noValidate
            className="flex flex-col gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              setTried(true);
              setPlaceProblem(null);
              if (reason && way && isWhole(amount) && (place || !asksPlace)) setAsking(true);
            }}
          >
            <p className="text-foreground font-medium">
              <bdi>{item}</bdi>
            </p>
            <FormField
              label={t(`${at}.reason.label`)}
              description={meaning}
              error={tried && !reason ? words("needed") : undefined}
              required
            >
              <NativeSelect
                value={reasonKey}
                onChange={(event) => {
                  setReasonKey(event.target.value);
                  setChosenWay("");
                }}
              >
                <option value="">{words("choose-reason")}</option>
                {reasons.record.filter(isOperators).map((one) => (
                  <option key={one.key} value={one.key}>
                    {tPages("option", {
                      label: reasonName(one),
                      description: kindName(one.kind, kinds.record),
                    })}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
            {sign === "either" && (
              <FormField
                label={words("way")}
                error={tried && !way ? words("needed") : undefined}
                required
              >
                <NativeSelect
                  value={chosenWay}
                  onChange={(event) => setChosenWay(event.target.value)}
                >
                  <option value="">{words("choose-way")}</option>
                  <option value="in">{words("in")}</option>
                  <option value="out">{words("out-way")}</option>
                </NativeSelect>
              </FormField>
            )}
            <FormField
              label={t(`${at}.qty.label`)}
              description={
                way && isWhole(amount)
                  ? words("stock-becomes", {
                      from: unit.quantity,
                      to: unit.quantity + (way === "out" ? -amount : amount),
                    })
                  : t(`${at}.qty.help`)
              }
              error={tried && !isWhole(amount) ? words("whole") : undefined}
              required
            >
              <NumberInput value={amount} onChange={setAmount} min={1} max={MOST} />
            </FormField>
            {asksPlace && (
              <FormField
                label={way === "out" ? words("from-which") : t(`${at}.loc.label`)}
                error={placeProblem ?? (tried && !place ? words("needed") : undefined)}
                required
              >
                <NativeSelect
                  value={place?.id ?? ""}
                  onChange={(event) => {
                    setPlace(event.target.value);
                    setPlaceProblem(null);
                  }}
                >
                  {!place && <option value="">{words("choose-location")}</option>}
                  {places.map((one) => (
                    <option key={one.id} value={one.id}>
                      {words("location-holds", {
                        name: placeName(one, reading),
                        count: one.quantity,
                      })}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
            )}
            <FormField label={t(`${at}.note.label`)} description={t(`${at}.note.help`)}>
              <Textarea
                value={note}
                maxLength={500}
                onChange={(event) => setNote(event.target.value)}
              />
            </FormField>
          </form>
        ) : failed.error ? (
          <ReadFailure error={failed.error} onRetry={() => void failed.refetch()} />
        ) : (
          <SkeletonText lines={5} />
        )}
      </ModalBody>
      <ModalFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tPages("cancel")}
        </Button>
        <Button
          type="submit"
          form="movement"
          disabled={!reasons.record || !kinds.record || finding}
        >
          {words("review")}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
