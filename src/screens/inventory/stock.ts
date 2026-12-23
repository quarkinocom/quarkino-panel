import {
  deleteStockReason,
  getEntry,
  getStocktake,
  listMovementKinds,
  listStockReasons,
  updateStockReason,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";
import { formatDay, formatNumber, META_SEPARATOR } from "@/lib/format";
import type { Chip, Reading, RecordSource } from "@/lib/pages/binding";
import type { PageAction } from "@/lib/pages/schema";
import { shippedName } from "@/lib/pages/shipped";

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

const KINDS = new Set([
  "stock_in",
  "sold_out",
  "returned_in",
  "returned_to_supplier",
  "written_off",
  "adjustment",
]);
/** A sale and a return write these themselves, and the server takes them from nobody else. */
const BY_THE_SERVER = new Set(["sold_out", "returned_in"]);

export const kindName = (key: string, { words }: Reading) =>
  KINDS.has(key) ? words(`kind.${key}`) : key;

/** The reasons the server ships, with the names it ships them under. */
const SHIPPED_REASONS: Readonly<Record<string, string>> = {
  reconciliation: "Reconciliation correction",
  stocktake: "Stocktake correction",
  cost_correction: "Cost correction",
  correction: "Manual correction",
  transfer: "Transfer between locations",
  sale_cancelled: "Sale cancelled before dispatch",
  customer_return: "Customer return",
  faulty_to_supplier: "Returned to supplier as faulty",
  sale: "Sold to a customer",
  opening_balance: "Opening balance",
  delivery: "Supplier delivery",
  damaged: "Damaged",
  lost: "Lost",
  stolen: "Stolen",
};

/** A reason, in the panel's word while it keeps the name it was shipped with. */
export const reasonName = ({ key, name }: Pick<Reason, "key" | "name">, { words }: Reading) =>
  shippedName(words, "reason-name", SHIPPED_REASONS, key, name);

export const isOperators = ({ kind }: Pick<Reason, "kind">) => !BY_THE_SERVER.has(kind);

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
