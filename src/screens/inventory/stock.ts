import {
  deleteStockReason,
  getEntry,
  getStocktake,
  listMovementKinds,
  listProductUnitLocations,
  listStock,
  listStockReasons,
  updateStockReason,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatDay, formatNumber, META_SEPARATOR } from "@/lib/format";
import type { Chip, Reading, RecordSource } from "@/lib/pages/binding";
import type { PageAction } from "@/lib/pages/schema";

export type Units = Answer<"listProductUnits">;
export type Unit = Units["units"][number];
export type Listed = Answer<"listStock">["units"][number];
export type Stocktake = Answer<"getStocktake">["stocktake"];
export type Line = Answer<"listStocktakeLines">["lines"][number];
export type Reason = Answer<"listStockReasons">["reasons"][number];
export type Kind = Answer<"listMovementKinds">["kinds"][number];
export type Piece = Answer<"getInventoryItemBySerial">["item"];
export type OptionPictures = Answer<"listProductOptionImages">["optionImages"][number];

/** The values that make a variant what it is. The answer leaves them open. */
export const optionsOf = (unit: Pick<Unit, "optionValues">): Record<string, string> =>
  Object.fromEntries(
    Object.entries(unit.optionValues).filter(
      (pair): pair is [string, string] => typeof pair[1] === "string" && pair[1] !== "",
    ),
  );

const variantOf = (unit: Pick<Unit, "optionValues">) =>
  Object.values(optionsOf(unit)).join(META_SEPARATOR);

/** What tells this unit from the product's others. */
export const variantName = (unit: Pick<Unit, "optionValues">, { words }: Reading) =>
  variantOf(unit) || words("own-unit");

/** What a unit is called away from its product: the product's name, then the variant. */
export const unitName = (
  unit: Pick<Unit, "optionValues" | "code"> & { product?: Listed["product"] },
  { words }: Reading,
  title = unit.product?.title,
): string =>
  [title, variantOf(unit)].filter(Boolean).join(META_SEPARATOR) || unit.code || words("own-unit");

export const availability = (
  { availability: state, retiredAt }: Pick<Unit, "availability" | "retiredAt">,
  { words }: Reading,
): Chip => {
  if (retiredAt) return { label: words("retired"), tone: "neutral" };
  if (state === "in_stock") return { label: words("in-stock"), tone: "success" };
  if (state === "reserved") return { label: words("held"), tone: "info" };
  return { label: words("sold-out"), tone: "danger" };
};

export const isLive = ({ retiredAt }: Pick<Unit, "retiredAt">) => !retiredAt;

/** The warning and the stop, side by side. Neither set is nothing to say. */
export const thresholds = (
  { lowStockThreshold: low, stopSellThreshold: stop }: Unit | Listed,
  { locale }: Reading,
): string | null => {
  if (low === null && stop === null) return null;
  const said = (value: number | null) => (value === null ? "—" : formatNumber(value, { locale }));
  return `${said(low)}${META_SEPARATOR}${said(stop)}`;
};

/** A sale window's day, whichever way the answer spells it. */
export const dayOf = (value: string | null) => (value ? value.slice(0, 10) : null);

export const saleWindow = (unit: Unit | Listed, { locale, words }: Reading): string | null => {
  const [from, to] = [dayOf(unit.saleFrom), dayOf(unit.saleTo)];
  const parts = [
    from && words("from-day", { day: formatDay(from, { locale }) }),
    to && words("until-day", { day: formatDay(to, { locale }) }),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(META_SEPARATOR) : null;
};

export const isOpen = ({ state }: Pick<Stocktake, "state">) => state === "OPEN";

export const stocktakeName = ({ note }: Pick<Stocktake, "note">, { words }: Reading) =>
  note?.trim() || words("no-note");

export const oneStocktake: RecordSource<Stocktake> = {
  operation: getStocktake,
  pick: (answer: Answer<"getStocktake">) => answer.stocktake,
};

/** A line may outlive its product, and then only its code is left to call it by. */
export const lineName = (line: Line, reading: Reading) => unitName(line, reading);

/** A sale and a return write these themselves, and the server takes them from nobody else. */
const BY_THE_SERVER = new Set(["sold_out", "returned_in"]);
/** Reasons written by a document: a transfer, a count, the start of the ledger. */
const BY_DOCUMENTS = new Set([
  "transfer",
  "stocktake",
  "opening_balance",
  "reconciliation",
  "cost_correction",
]);

/** A kind, in the server's words, or by its key where the kinds are not read. */
export const kindName = (key: string, kinds: readonly Kind[] | undefined) =>
  kinds?.find((one) => one.key === key)?.label ?? key;

/** A reason, in the server's words. */
export const reasonName = ({ key, label }: { key: string; label?: string | null }) => label || key;

export const isOperators = ({ key, kind }: Pick<Reason, "key" | "kind">) =>
  !BY_THE_SERVER.has(kind) && !BY_DOCUMENTS.has(key);

export const wayChip = ({ sign }: Pick<Kind, "sign">, { words }: Reading): Chip =>
  sign === "in"
    ? { label: words("in"), tone: "success" }
    : sign === "out"
      ? { label: words("out-way"), tone: "danger" }
      : { label: words("either"), tone: "info" };

export const everyKind: RecordSource<readonly Kind[]> = {
  operation: listMovementKinds,
  pick: (answer: Answer<"listMovementKinds">) => answer.kinds,
};

export const activeReasons: RecordSource<readonly Reason[]> = {
  operation: listStockReasons,
  pick: (answer: Answer<"listStockReasons">) => answer.reasons,
};

/** With the ones that are off, which only this page has a use for. */
export const everyReason: RecordSource<readonly Reason[]> = {
  ...activeReasons,
  query: () => ({ includeInactive: "true" }),
};

const EDIT_REASON: PageAction = {
  id: "edit-reason",
  label: "words.edit-reason",
  icon: "edit",
  operation: updateStockReason,
  to: "dialog:reason",
};
const DELETE_REASON: PageAction = {
  id: "delete-reason",
  label: "words.delete-reason",
  icon: "trash",
  tone: "danger",
  operation: deleteStockReason,
  to: "dialog:deleteReason",
};
/** The server never deletes one its own writes name. */
export const reasonActions = ({ isSystem }: Reason): readonly PageAction[] =>
  isSystem ? [EDIT_REASON] : [EDIT_REASON, DELETE_REASON];

/** The product's own name, which the answer about its units leaves out. */
export const productTitle = (entryId: string): RecordSource<string> => ({
  operation: getEntry,
  params: () => ({ id: entryId }),
  pick: (answer: Answer<"getEntry">) => answer.entry?.title,
});

/* ---- One unit, wherever it is kept --------------------------------------- */

export type UnitPlaces = Answer<"listProductUnitLocations">;
export type Place = UnitPlaces["locations"][number];
export type Movement = Answer<"listProductUnitMovements">["movements"][number];
export type StockLocation = Answer<"listStockLocations">["locations"][number];

/** No operation answers one unit, so the list is asked for its id, retired or not. */
export const oneListedUnit: RecordSource<Listed> = {
  operation: listStock,
  query: ({ id }) => ({ ids: id!, includeRetired: "true" }),
  pick: (answer: Answer<"listStock">) => answer.units[0],
};

/** What each location of the unit's organisation holds of it, the default first. */
export const placesOf = (id: string): RecordSource<readonly Place[]> => ({
  operation: listProductUnitLocations,
  params: () => ({ id }),
  pick: (answer: UnitPlaces) => answer.locations,
});

export const placeName = (
  { isDefault, name }: Pick<Place, "isDefault" | "name">,
  { words }: Reading,
) => (isDefault ? words("location-default", { name }) : name);

/** Where a count is taken; one opened before counts had a location is of them all. */
export const countedAt = ({ location }: Pick<Stocktake, "location">, { words }: Reading) =>
  location?.name ?? words("every-location");

const DOCUMENTS = new Set([
  "reservation",
  "claim",
  "stocktake",
  "stock_transfer",
  "composite",
  "cost_correction",
]);
/** What wrote a line of the ledger. The server sends its kind, and no number a person knows. */
export const documentName = ({ documentType }: Movement, { words }: Reading) =>
  documentType && (DOCUMENTS.has(documentType) ? words(`document.${documentType}`) : documentType);
