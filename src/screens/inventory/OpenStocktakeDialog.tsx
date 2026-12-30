"use client";
import * as React from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import { isAppError } from "@/lib/api/app-error";
import { listStockLocations, openStocktake } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import type { ChosenRows } from "@/lib/pages/bulk";
import type { CustomDialogProps, FieldBindings, Refusal, RecordSource } from "@/lib/pages/binding";
import { Note } from "@/lib/pages/PageDialogs";
import { usePage, useRecord } from "@/lib/pages/PageProvider";

import { DialogForm, takenOver } from "../orders/DialogForm";
import { isLive, placeName, type StockLocation, type Units } from "./stock";
import { listedIn, useUnitNames } from "./unit-names";

const LOCATIONS: RecordSource<readonly StockLocation[]> = {
  operation: listStockLocations,
  pick: (answer: Answer<"listStockLocations">) => answer.locations,
};
const PLACE: keyof Body<"openStocktake"> = "stockLocationId";
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/**
 * A count of one location: of every counted unit, of one product's when it is opened
 * from the product's page, or of the ones chosen in the list. Which location is asked only where there is
 * more than one; alone, the server's default is the one.
 */
export function OpenStocktakeDialog({ record, onClose }: CustomDialogProps) {
  const about = record as Units | ChosenRows | undefined;
  const chosen =
    about &&
    ("ids" in about ? about.ids : about.units.filter(isLive).map(({ id }) => id));
  const { config, offered, perform, reading, tools } = usePage();
  const { words } = reading;
  const mayList = offered(listStockLocations);
  const { record: locations, error, refetch } = useRecord(mayList ? LOCATIONS : undefined);
  const [refused, setRefused] = React.useState<readonly string[]>([]);
  const nameOf = useUnitNames(refused);

  const asks = (locations?.length ?? 0) > 1;
  const bindings: FieldBindings = {
    loc: {
      name: PLACE,
      required: true,
      options: () =>
        (locations ?? []).map((one) => ({ value: one.id, label: placeName(one, reading) })),
    },
    note: { name: "note", rules: { maxLength: 2000 } },
  };
  return (
    <DialogForm
      id="openStocktake"
      values={{
        scope:
          about && "ids" in about
            ? words("count-chosen", { count: about.ids.length })
            : words(about ? "count-product" : "count-every"),
      }}
      fields={(config.dialogs.openStocktake!.fields ?? []).filter(({ id }) => id !== "loc" || asks)}
      bindings={bindings}
      initial={{ stockLocationId: locations?.find(({ isDefault }) => isDefault)?.id }}
      instead={mayList && !locations && !error ? <SkeletonText lines={4} /> : undefined}
      onClose={onClose}
      onSubmit={async (values) => {
        setRefused([]);
        const place = text(values.stockLocationId);
        const note = text(values.note);
        const body: Body<"openStocktake"> = {
          ...(asks && place ? { stockLocationId: place } : {}),
          ...(note ? { note } : {}),
          ...(chosen ? { productUnitIds: [...chosen] } : {}),
        };
        try {
          const answer = (await perform(openStocktake, { body })) as Answer<"openStocktake">;
          tools.go("stocktake", { id: answer.stocktake.id });
        } catch (failure) {
          if (!isAppError(failure)) throw failure;
          if (failure.key === "inventory.stocktake_unit_already_counted") {
            tools.open("stocktakeOverlap", { error: failure, record } satisfies Refusal<unknown>);
            return takenOver();
          }
          setRefused(listedIn<string>(failure, "productUnitIds"));
          if (
            failure.key === "inventory.location_retired" ||
            failure.key === "inventory.location_not_found"
          ) {
            void refetch();
            throw { ...failure, fields: { stockLocationId: failure.message } };
          }
          throw failure;
        }
      }}
    >
      {refused.length > 0 && (
        <Note tone="warning">
          {words("units-refused")}
          <ul className="list-inside list-disc">
            {refused.map((id) => (
              <li key={id}>
                <bdi>{nameOf(id)}</bdi>
              </li>
            ))}
          </ul>
        </Note>
      )}
    </DialogForm>
  );
}
