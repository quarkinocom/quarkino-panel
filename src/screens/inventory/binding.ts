import {
  getInventoryItemBySerial,
  listMovementKinds,
  listProductUnits,
  listStock,
  listStocktakes,
  updateProductUnit,
} from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body } from "@/lib/api/shapes";
import { formatDate, formatNumber, META_SEPARATOR } from "@/lib/format";
import { fromPairs, toPairs } from "@/lib/forms/key-value";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  RecordSource,
} from "@/lib/pages/binding";
import { perAnswer } from "@/lib/pages/per-answer";

import { CompleteDialog } from "./CompleteDialog";
import { CountPage } from "./CountPage";
import { KindsDialog } from "./KindsDialog";
import { MovementDialog } from "./MovementDialog";
import { TransferDialog } from "./TransferDialog";
import { OptionPictures } from "./OptionPictures";
import { OptionPicturesDialog } from "./OptionPicturesDialog";
import { PieceOrders } from "./PieceOrders";
import { ProductName } from "./ProductName";
import { Reasons } from "./Reasons";
import { RetiredUnits } from "./RetiredUnits";
import { RetireDialog } from "./RetireDialog";
import {
  availability,
  dayOf,
  isLive,
  isOpen,
  kindName,
  lineName,
  oneStocktake,
  optionsOf,
  saleWindow,
  stocktakeName,
  thresholds,
  unitName,
  variantName,
  type Kind,
  type Line,
  type Listed,
  type Piece,
  type Reason,
  type Stocktake,
  type Unit,
  type Units,
} from "./stock";
import { CountedLines, UncountedLines } from "./stocktake-lines";
import { Warranty } from "./Warranty";

type StocktakeRow = Answer<"listStocktakes">["stocktakes"][number];
type UnitChanges = Body<"updateProductUnit">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const number = (value: unknown) => (typeof value === "number" ? value : null);
const pairs = (value: unknown) =>
  Object.fromEntries(
    Object.entries(fromPairs(toPairs(value))).map(([key, one]) => [key, one.trim()]),
  );

const stock: ListBinding<Listed> = {
  kind: "list",
  operation: listStock,
  rowId: ({ id }) => id,
  rowName: unitName,
  // A unit whose product cannot be opened has no `entryId`, so no page to lead to.
  rowParams: ({ id, product }) => ({
    id,
    ...(product?.entryId ? { entryId: product.entryId } : {}),
  }),
  counts: [
    { words: "count-total" },
    { words: "count-low", filters: { stock: "low" } },
    { words: "count-out", filters: { stock: "out" } },
  ],
  columns: {
    p: {
      value: (unit, reading) => ({
        title: unit.product?.title ?? reading.words("no-product"),
        subtitle: variantName(unit, reading),
      }),
    },
    code: { value: ({ code }) => code, sort: "code" },
    qty: { value: ({ quantity }) => quantity, sort: "quantity" },
    av: { value: availability },
    th: { value: thresholds },
    cnt: { value: ({ tracksQuantity }) => tracksQuantity },
    win: {
      value: (unit, reading) => {
        const days = saleWindow(unit, reading);
        return days === null ? null : { title: days };
      },
    },
  },
  filters: {
    stock: {
      key: "stock",
      options: ({ words }) => [
        { value: "low", label: words("low") },
        { value: "out", label: words("out") },
      ],
    },
    retired: {
      key: "includeRetired",
      options: ({ words }) => [{ value: "true", label: words("with-retired") }],
    },
  },
};

const sizeOf = (unit: Unit, { locale }: Reading): string | null => {
  const { weightGrams, lengthMm, widthMm, heightMm } = unit;
  const unitOf = (value: number, name: string) =>
    formatNumber(value, { locale, style: "unit", unit: name });
  const box = [lengthMm, widthMm, heightMm];
  const parts = [
    weightGrams === null ? null : unitOf(weightGrams, "gram"),
    box.every((side) => side !== null)
      ? box.map((side) => unitOf(side!, "millimeter")).join(" × ")
      : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(META_SEPARATOR) : null;
};

const liveUnits = perAnswer((answer: Units) =>
  answer.units.filter(isLive).toSorted((one, other) => one.position - other.position),
);

const units: RecordBinding<Units> = {
  kind: "record",
  source: { operation: listProductUnits },
  blocks: {
    "variants.variants-in-display-order": {
      kind: "table",
      operation: listProductUnits,
      pick: liveUnits,
      rowId: (unit: Unit) => unit.id,
      rowName: variantName,
      rowParams: ({ id }: Unit) => ({ id }),
      empty: "no-units",
      columns: {
        v: {
          value: (unit: Unit, reading: Reading) => ({
            title: variantName(unit, reading),
            subtitle: unit.code ?? reading.words("no-code"),
          }),
        },
        q: { value: ({ quantity }: Unit) => quantity },
        a: { value: availability },
        th: { value: thresholds },
        c: { value: ({ tracksQuantity }: Unit) => tracksQuantity },
        w: { value: sizeOf },
      },
    },
    "variants.retired": { kind: "custom", Component: RetiredUnits, framed: true },
    "variants.what-tells-the-variants-apart": {
      kind: "fields",
      rows: {
        options: {
          value: (answer: Units) =>
            [...new Set(answer.units.flatMap((unit) => Object.keys(optionsOf(unit))))].join(
              META_SEPARATOR,
            ),
        },
      },
    },
    "variants.stock-belongs-to-the-product": { kind: "custom", Component: ProductName },
    "pictures-by-option.values-with-their-own-pictures": {
      kind: "custom",
      Component: OptionPictures,
      framed: true,
    },
  },
};

const oneUnit: RecordSource<Unit> = {
  operation: listProductUnits,
  pick: (answer: Units, { id }) => answer.units.find((unit) => unit.id === id),
};

const size = { rules: { min: 0, max: 10_000_000 } };
const identity: FieldBindings = {
  code: { name: "code", rules: { maxLength: 64 } },
  position: { name: "position", rules: { min: 0, max: 100_000 } },
  options: { name: "optionValues", rules: { max: 16 } },
  tracks: { name: "tracksQuantity" },
  weight: { name: "weightGrams", rules: { min: 0, max: 100_000_000 } },
};

const formOf = (unit: Unit): FormValues => ({
  code: unit.code,
  position: unit.position,
  optionValues: toPairs(optionsOf(unit)),
  tracksQuantity: unit.tracksQuantity,
  saleFrom: dayOf(unit.saleFrom),
  saleTo: dayOf(unit.saleTo),
  weightGrams: unit.weightGrams,
  lengthMm: unit.lengthMm,
  widthMm: unit.widthMm,
  heightMm: unit.heightMm,
});

/** The form's values as the request has them. A position cannot be empty, so then it is not sent. */
const unitOf = (values: FormValues): UnitChanges => ({
  code: text(values.code) || null,
  ...(number(values.position) === null ? {} : { position: number(values.position)! }),
  optionValues: pairs(values.optionValues),
  tracksQuantity: values.tracksQuantity === true,
  saleFrom: text(values.saleFrom) || null,
  saleTo: text(values.saleTo) || null,
  weightGrams: number(values.weightGrams),
  lengthMm: number(values.lengthMm),
  widthMm: number(values.widthMm),
  heightMm: number(values.heightMm),
});

const canonical = (value: unknown) =>
  JSON.stringify(
    value && typeof value === "object"
      ? Object.entries(value).toSorted(([one], [other]) => one.localeCompare(other))
      : value,
  );

const unitForm: FormBinding<Unit> = {
  kind: "form",
  fields: {
    ...identity,
    from: { name: "saleFrom" },
    to: { name: "saleTo" },
    length: { name: "lengthMm", ...size },
    width: { name: "widthMm", ...size },
    height: { name: "heightMm", ...size },
  },
  edit: {
    source: oneUnit,
    operation: updateProductUnit,
    name: (unit) => Object.values(optionsOf(unit)).join(META_SEPARATOR) || unit.code || unit.id,
    initial: formOf,
    // Only what changed: the last save wins field by field, and a combination a
    // cart already names is refused even when it is sent back as it was.
    request: (values, _page, unit) => {
      const before = unitOf(formOf(unit)) as Record<string, unknown>;
      const changed = Object.entries(unitOf(values)).filter(
        ([name, value]) => canonical(value) !== canonical(before[name]),
      );
      const body: UnitChanges =
        changed.length > 0
          ? (Object.fromEntries(changed) as UnitChanges)
          : { position: unit.position };
      return { params: { id: unit.id }, body };
    },
  },
  blocks: {
    "right-now": {
      kind: "fields",
      source: oneUnit,
      rows: {
        stock: { value: ({ quantity }: Unit) => quantity },
        availability: { value: availability },
        "warn-at": { value: ({ lowStockThreshold }: Unit) => lowStockThreshold },
        "stop-at": { value: ({ stopSellThreshold }: Unit) => stopSellThreshold },
      },
    },
  },
};

const state = ({ state: one }: Pick<Stocktake, "state">, { words }: Reading): Chip =>
  one === "OPEN"
    ? { label: words("open"), tone: "info" }
    : one === "COMPLETED"
      ? { label: words("completed"), tone: "success" }
      : { label: words("abandoned"), tone: "neutral" };

const countedOf = ({ lines, linesCounted }: Stocktake | StocktakeRow, { words }: Reading) =>
  words("counted-of", { counted: linesCounted, lines });

/** Nothing is adjusted before the close, so until then there is no figure. */
const adjusted = ({ state: one, linesAdjusted }: Stocktake | StocktakeRow) =>
  one === "COMPLETED" ? linesAdjusted : null;

const whoAndWho = ({ openedBy, closedBy }: Stocktake | StocktakeRow, { words }: Reading): string =>
  [
    openedBy && words("opened-by", { name: openedBy.displayName }),
    closedBy && words("closed-by", { name: closedBy.displayName }),
  ]
    .filter(Boolean)
    .join(META_SEPARATOR);

const stocktakes: ListBinding<StocktakeRow> = {
  kind: "list",
  operation: listStocktakes,
  rowId: ({ id }) => id,
  rowName: stocktakeName,
  rowParams: ({ id }) => ({ id }),
  counts: [
    { words: "count-stocktakes" },
    { words: "count-open-stocktakes", filters: { state: "OPEN" } },
  ],
  columns: {
    n: {
      value: (row, reading) => ({
        title: stocktakeName(row, reading),
        subtitle: whoAndWho(row, reading),
      }),
    },
    s: { value: state },
    l: { value: countedOf },
    a: { value: adjusted },
    o: { value: ({ openedAt }) => openedAt, sort: "openedAt" },
    c: { value: ({ completedAt }) => completedAt, sort: "completedAt" },
  },
  filters: {
    state: {
      key: "state",
      options: ({ words }) => [
        { value: "OPEN", label: words("open") },
        { value: "COMPLETED", label: words("completed") },
        { value: "ABANDONED", label: words("abandoned") },
      ],
    },
    opened: { key: "opened", range: true },
  },
};

const stocktake: RecordBinding<Stocktake> = {
  kind: "record",
  source: oneStocktake,
  title: stocktakeName,
  subtitle: whoAndWho,
  chips: (record, reading) => [state(record, reading)],
  blocks: {
    callout: { kind: "callout", when: isOpen },
    "lines.stats": {
      kind: "stats",
      items: {
        lines: { value: ({ lines }: Stocktake) => lines },
        counted: { value: ({ linesCounted }: Stocktake) => linesCounted },
        differing: { value: adjusted },
      },
    },
    "lines.counted-lines": { kind: "custom", Component: CountedLines },
    "lines.this-count": {
      kind: "fields",
      rows: {
        note: { value: ({ note }: Stocktake) => note },
        "opened-by": { value: ({ openedBy }: Stocktake) => openedBy?.displayName },
        opened: {
          value: ({ openedAt }: Stocktake, { locale }: Reading) => formatDate(openedAt, { locale }),
        },
      },
    },
    "lines.manual-corrections-meanwhile": { kind: "callout", when: isOpen },
    "not-counted.still-to-count": { kind: "custom", Component: UncountedLines },
  },
};

const PIECE_TONE: Record<Piece["state"], Chip["tone"]> = {
  AVAILABLE: "success",
  RESERVED: "info",
  SOLD: "neutral",
  WITHDRAWN: "warning",
};

/** Where one piece stands: on the shelf, held for someone, sold, or taken out. */
const pieceState = ({ state: one }: Piece, { words }: Reading): Chip => ({
  label: words(`piece-${one}`),
  tone: PIECE_TONE[one],
});

const item: RecordBinding<Piece> = {
  kind: "record",
  source: {
    operation: getInventoryItemBySerial,
    pick: (answer: Answer<"getInventoryItemBySerial">) => answer.item,
  },
  title: ({ serial }) => serial,
  blocks: {
    "piece.what-we-know-about-this-piece": {
      kind: "fields",
      rows: {
        serial: { value: ({ serial }: Piece) => serial },
        unit: { value: ({ productUnit }: Piece) => productUnit?.code },
        state: { value: pieceState },
        condition: { value: ({ condition }: Piece) => condition },
        acquired: {
          value: ({ acquiredAt }: Piece, { locale }: Reading) =>
            acquiredAt ? formatDate(acquiredAt, { locale }) : null,
        },
        note: { value: ({ note }: Piece) => note },
      },
    },
    "piece.orders": { kind: "custom", Component: PieceOrders, framed: true },
    "warranty.warranty-registration": { kind: "custom", Component: Warranty },
  },
};

const setThresholds: FormDialogBinding<Unit | Listed> = {
  kind: "form",
  fields: {
    low: { name: "lowStockThreshold", rules: { min: 0, max: 1_000_000_000 } },
    stop: { name: "stopSellThreshold", rules: { min: 0, max: 1_000_000_000 } },
  },
  initial: ({ lowStockThreshold, stopSellThreshold }) => ({ lowStockThreshold, stopSellThreshold }),
  request: ({ lowStockThreshold, stopSellThreshold }, _page, unit) => ({
    params: { id: unit.id },
    body: {
      lowStockThreshold: number(lowStockThreshold),
      stopSellThreshold: number(stopSellThreshold),
    } satisfies Body<"setProductUnitThresholds">,
  }),
};

const variant: FormDialogBinding<Units> = {
  kind: "form",
  fields: identity,
  // The product's options are the first variant's. Only their names are known here.
  initial: ({ units: all }) => ({
    optionValues: Object.keys(
      optionsOf(
        all.find((unit) => Object.keys(optionsOf(unit)).length > 0) ?? { optionValues: {} },
      ),
    ).map((key) => ({ key, value: "" })),
    tracksQuantity: true,
  }),
  request: (values) => ({
    body: {
      optionValues: pairs(values.optionValues),
      tracksQuantity: values.tracksQuantity === true,
      ...(text(values.code) ? { code: text(values.code) } : {}),
      ...(number(values.position) === null ? {} : { position: number(values.position)! }),
      ...(number(values.weightGrams) === null ? {} : { weightGrams: number(values.weightGrams) }),
    } satisfies Body<"createProductVariant">,
  }),
};

/** From the lists it is every counted unit; from a product's page, that product's. */
const openStocktake: FormDialogBinding<Units | undefined> = {
  kind: "form",
  values: (product, { words }) => ({ scope: words(product ? "count-product" : "count-every") }),
  fields: { note: { name: "note", rules: { maxLength: 2000 } } },
  request: ({ note }, _page, product) => ({
    body: {
      ...(text(note) ? { note: text(note) } : {}),
      ...(product ? { productUnitIds: product.units.filter(isLive).map(({ id }) => id) } : {}),
    } satisfies Body<"openStocktake">,
  }),
  after: (answer: Answer<"openStocktake">, tools) =>
    tools.go("stocktake", { id: answer.stocktake.id }),
};

const counts: FormDialogBinding<Line> = {
  kind: "form",
  values: (line, reading) => ({ name: lineName(line, reading) }),
  fields: {
    qty: { name: "countedQuantity", rules: { min: 0, max: 2_147_483_647 } },
    note: { name: "note", rules: { maxLength: 2000 } },
  },
  initial: ({ countedQuantity, note }) => ({ countedQuantity, note }),
  request: ({ countedQuantity, note }, _page, line) => ({
    body: {
      counts: [
        {
          productUnitId: line.productUnitId,
          countedQuantity: number(countedQuantity) ?? 0,
          note: text(note) || null,
        },
      ],
    } satisfies Body<"recordStocktakeCounts">,
  }),
};

const reasonRules = {
  name: { name: "name", rules: { maxLength: 120 } },
  order: { name: "sortOrder", rules: { min: 0, max: 10_000 } },
  active: { name: "isActive" },
} satisfies FieldBindings;

const newReason: FormDialogBinding<undefined> = {
  kind: "form",
  fields: {
    kind: {
      name: "kind",
      choices: {
        operation: listMovementKinds,
        pick: (answer: Answer<"listMovementKinds">) => answer.kinds,
        choice: ({ key }: Kind, _page, _about, reading) => ({
          value: key,
          label: kindName(key, reading),
        }),
      },
    },
    key: { name: "key", rules: { maxLength: 64 } },
    ...reasonRules,
  },
  initial: () => ({ isActive: true }),
  request: ({ kind, key, name, sortOrder, isActive }) => ({
    body: {
      kind: text(kind),
      key: text(key),
      name: text(name),
      ...(number(sortOrder) === null ? {} : { sortOrder: number(sortOrder)! }),
      isActive: isActive === true,
    } satisfies Body<"createStockReason">,
  }),
};

const reason: FormDialogBinding<Reason> = {
  kind: "form",
  fields: { kind: { name: "kind" }, key: { name: "key" }, ...reasonRules },
  initial: ({ kind, key, name, sortOrder, isActive }) => ({
    kind,
    key,
    name,
    sortOrder,
    isActive,
  }),
  request: ({ name, sortOrder, isActive }, _page, { id }) => ({
    params: { id },
    body: {
      name: text(name),
      ...(number(sortOrder) === null ? {} : { sortOrder: number(sortOrder)! }),
      isActive: isActive === true,
    } satisfies Body<"updateStockReason">,
  }),
};

const hasProduct = { when: ({ product }: Listed) => product !== null };
const whileOpen = { when: isOpen };
const live = { when: isLive };
/** A product's own unit leaves with the product, and never by itself. */
const retirable = { when: (unit: Unit | Listed) => isLive(unit) && !unit.isImplicit };

export const binding: PageBinding = {
  views: {
    stock,
    units,
    unitForm,
    stocktakes,
    stocktake,
    count: { kind: "custom", Component: CountPage },
    reasons: { kind: "custom", Component: Reasons },
    item,
  },
  actions: {
    "this-product-s-units": hasProduct,
    "edit-unit": { when: (unit: Listed) => isLive(unit) && unit.product !== null },
    "retire-variant": retirable,
    retire: retirable,
    edit: live,
    thresholds: live,
    "count-this-product": { when: ({ units: all }: Units) => all.some(isLive) },
    "continue-counting": whileOpen,
    "start-counting": whileOpen,
    "close-and-correct": whileOpen,
    abandon: whileOpen,
    "abandon-the-count": whileOpen,
  },
  dialogs: {
    movement: { kind: "custom", Component: MovementDialog },
    transfer: { kind: "custom", Component: TransferDialog },
    thresholds: setThresholds,
    retire: { kind: "custom", Component: RetireDialog },
    variant,
    optionImages: { kind: "custom", Component: OptionPicturesDialog },
    openStocktake,
    counts,
    complete: { kind: "custom", Component: CompleteDialog },
    abandon: {
      kind: "confirm",
      request: ({ id }: Stocktake) => ({ params: { id } }),
      typed: ({ linesCounted }: Stocktake) => String(linesCounted),
    },
    serial: {
      kind: "form",
      fields: {
        serial: {
          name: "serial",
          rules: { maxLength: 128 },
          autocomplete: "off",
          // A serial nobody has is said on the box it was typed in, not as a failed save.
          errors: ["inventory.item_not_found"],
        },
      },
      request: ({ serial }) => ({ params: { serial: text(serial) } }),
      after: (answer: Answer<"getInventoryItemBySerial">, tools) =>
        tools.go("item", { serial: answer.item.serial }),
    },
    kinds: { kind: "custom", Component: KindsDialog },
    newReason,
    reason,
    deleteReason: {
      kind: "confirm",
      request: ({ id }: Reason) => ({ params: { id } }),
    },
  },
};
