import {
  getInventoryItemBySerial,
  listMovementKinds,
  listProductUnitLocations,
  listProductUnitMovements,
  listProductUnits,
  listStock,
  listStockLocations,
  listStockReasons,
  listStocktakes,
  openStocktake,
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

import { fixedTabs } from "../saved-views";
import { CompleteDialog } from "./CompleteDialog";
import { CountPage } from "./CountPage";
import { KindsDialog } from "./KindsDialog";
import { MovementDialog } from "./MovementDialog";
import { OpenStocktakeDialog } from "./OpenStocktakeDialog";
import { OptionPictures } from "./OptionPictures";
import { OptionPicturesDialog } from "./OptionPicturesDialog";
import { PieceOrders } from "./PieceOrders";
import { pieceState } from "./pieces";
import { ProductName } from "./ProductName";
import { Reasons } from "./Reasons";
import {
  LocationCountedDialog,
  LocationHoldsStockDialog,
  StocktakeOverlapDialog,
} from "./refused-dialogs";
import { RetiredUnits } from "./RetiredUnits";
import { RetireDialog } from "./RetireDialog";
import {
  availability,
  dayOf,
  isLive,
  isOpen,
  countedAt,
  documentName,
  lineName,
  oneListedUnit,
  oneStocktake,
  optionsOf,
  placeName,
  reasonName,
  saleWindow,
  stocktakeName,
  thresholds,
  unitName,
  variantName,
  type Kind,
  type Line,
  type Listed,
  type Movement,
  type Piece,
  type Place,
  type Reason,
  type StockLocation,
  type Stocktake,
  type Unit,
  type UnitPlaces,
  type Units,
} from "./stock";
import { CountedLines, UncountedLines } from "./stocktake-lines";
import { TransferDialog, TransferFromDialog } from "./TransferDialog";
import { LocationsNote, PieceFacts, StockAtNote, UnitLedgers } from "./unit-parts";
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
  savedViews: fixedTabs("stock", listStock, {
    low: { stock: "low" },
    out: { stock: "out" },
  }),
  rowId: ({ id }) => id,
  rowName: unitName,
  // A unit whose product cannot be opened has no `entryId`, so no page to lead to.
  rowParams: ({ id, product }) => ({
    id,
    ...(product?.entryId ? { entryId: product.entryId } : {}),
  }),
  bulk: {
    operation: openStocktake,
    params: {},
    acts: { "count-these-in-a-stocktake": "count" },
    opens: { "count-these-in-a-stocktake": "openStocktake" },
    most: 500,
    subject: "units-chosen",
  },
  counts: [
    { words: "count-total" },
    { words: "count-low", filters: { stock: "low" } },
    { words: "count-out", filters: { stock: "out" } },
  ],
  columns: {
    p: {
      value: (unit, reading) => ({
        title: unit.product?.title ?? reading.words("no-product"),
        subtitle: [
          variantName(unit, reading),
          // What one location holds stands with the unit; the figure beside it is the total.
          unit.quantityAtLocation !== null &&
            reading.words("here", { count: unit.quantityAtLocation }),
        ]
          .filter(Boolean)
          .join(META_SEPARATOR),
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
    location: {
      key: "locationId",
      choices: {
        operation: listStockLocations,
        pick: (answer: Answer<"listStockLocations">) => answer.locations,
        choice: (one: StockLocation, _page, _about, reading) => ({
          value: one.id,
          label: placeName(one, reading),
        }),
      },
    },
    retired: {
      key: "includeRetired",
      options: ({ words }) => [{ value: "true", label: words("with-retired") }],
    },
  },
};

/** What one location holds, the units that are retired among it. */
const stockAt: ListBinding<Listed> = {
  kind: "list",
  operation: listStock,
  query: ({ id }) => ({ filters: { locationId: id!, includeRetired: "true" } }),
  rowId: ({ id }) => id,
  rowName: unitName,
  rowParams: ({ id }) => ({ id }),
  Above: StockAtNote,
  columns: {
    p: {
      value: (unit, reading) => ({
        title: unit.product?.title ?? reading.words("no-product"),
        subtitle: variantName(unit, reading),
      }),
    },
    code: { value: ({ code }) => code, sort: "code" },
    here: { value: ({ quantityAtLocation }) => quantityAtLocation },
    qty: { value: ({ quantity }) => quantity, sort: "quantity" },
    av: { value: availability },
  },
  filters: { stock: stock.filters!.stock! },
};

const locations: ListBinding<StockLocation> = {
  kind: "list",
  operation: listStockLocations,
  query: () => ({ filters: { includeRetired: "true" } }),
  pick: (answer: Answer<"listStockLocations">) => answer.locations,
  rowId: ({ id }) => id,
  rowName: ({ name }) => name,
  rowParams: ({ id }) => ({ id }),
  Above: LocationsNote,
  columns: {
    n: { value: ({ name }) => name },
    key: { value: ({ key }) => key },
    d: { value: ({ isDefault }, { words }) => (isDefault ? words("is-default") : null) },
    s: {
      value: ({ retiredAt }, { words }) =>
        retiredAt
          ? { label: words("retired"), tone: "neutral" }
          : { label: words("in-use"), tone: "success" },
    },
    r: { value: ({ retiredAt }) => retiredAt },
  },
};

const balanceOf: RecordSource<number> = {
  operation: listProductUnitMovements,
  query: () => ({ pageSize: "1" }),
  pick: (answer: Answer<"listProductUnitMovements">) => answer.balance,
};
const itsPlaces: RecordSource<readonly Place[]> = {
  operation: listProductUnitLocations,
  pick: (answer: UnitPlaces) => answer.locations,
};

/** One unit: every line of its ledger, and what each location holds of it. */
const unit: RecordBinding<Listed> = {
  kind: "record",
  source: oneListedUnit,
  title: unitName,
  subtitle: ({ code, lowStockThreshold: low, stopSellThreshold: stop, maxPerOrder }, { words }) =>
    [
      code ?? words("no-code"),
      low !== null && words("unit-warn", { count: low }),
      stop !== null && words("unit-stop", { count: stop }),
      maxPerOrder !== null && words("unit-most", { count: maxPerOrder }),
    ]
      .filter(Boolean)
      .join(META_SEPARATOR),
  chips: (one, reading) => [
    availability(one, reading),
    { label: reading.words("pieces", { count: one.quantity }), tone: "neutral" },
  ],
  blocks: {
    "ledger.lines-newest-first": {
      kind: "table",
      operation: listProductUnitMovements,
      rowId: ({ id }: Movement) => id,
      rowName: ({ reason: why }: Movement) => reasonName(why),
      empty: "no-movements",
      within: "when",
      narrowedBy: {
        key: "reasonKey",
        label: "reason",
        all: "any-reason",
        choices: {
          operation: listStockReasons,
          query: () => ({ filters: { includeInactive: "true" } }),
          pick: (answer: Answer<"listStockReasons">) => answer.reasons,
          choice: (one: Reason) => ({ value: one.key, label: reasonName(one) }),
        },
      },
      columns: {
        r: {
          value: ({ reason: why, note }: Movement) => ({
            title: reasonName(why),
            subtitle: note ?? undefined,
          }),
        },
        q: {
          value: ({ quantity }: Movement, { locale }: Reading) =>
            formatNumber(quantity, { locale, signDisplay: "always" }),
          sort: "quantity",
        },
        loc: { value: ({ location }: Movement) => location.name },
        w: {
          value: ({ actor }: Movement, { words }: Reading) =>
            actor?.displayName ?? words("by-the-system"),
        },
        d: { value: documentName },
        t: { value: ({ occurredAt }: Movement) => occurredAt, sort: "occurredAt" },
      },
    },
    "ledger.stats": {
      kind: "stats",
      source: balanceOf,
      items: { "all-lines-add-up-to": { value: (balance: number) => balance } },
    },
    "ledger.callout": { kind: "callout" },
    "locations.what-each-location-holds": {
      kind: "table",
      operation: listProductUnitLocations,
      pick: (answer: UnitPlaces) => answer.locations,
      rowId: ({ id }: Place) => id,
      rowName: ({ name }: Place) => name,
      empty: "no-locations",
      columns: {
        l: { value: ({ key, name }: Place) => ({ title: name, subtitle: key }) },
        k: {
          value: ({ isDefault, retiredAt }: Place, { words }: Reading) =>
            isDefault
              ? { label: words("is-default"), tone: "info" }
              : retiredAt
                ? { label: words("retired"), tone: "neutral" }
                : null,
        },
        q: { value: ({ quantity }: Place) => quantity },
      },
    },
    "locations.callout": {
      kind: "callout",
      source: itsPlaces,
      when: (places: readonly Place[]) => places.length > 1,
    },
    "locations.you-have-only-one-location": {
      kind: "callout",
      source: itsPlaces,
      when: (places: readonly Place[]) => places.length === 1,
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
        mx: { value: ({ maxPerOrder }: Unit) => maxPerOrder },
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
    "stock-ledger.this-product-s-stock-ledger": {
      kind: "custom",
      Component: UnitLedgers,
      framed: true,
    },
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
  savedViews: fixedTabs("stocktakes", listStocktakes, {
    open: { state: "OPEN" },
    completed: { state: "COMPLETED" },
    abandoned: { state: "ABANDONED" },
  }),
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
    loc: { value: countedAt },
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
  subtitle: (one, reading) =>
    [reading.words("at-named", { name: countedAt(one, reading) }), whoAndWho(one, reading)]
      .filter(Boolean)
      .join(META_SEPARATOR),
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
        location: { value: countedAt },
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

const item: RecordBinding<Piece> = {
  kind: "record",
  source: {
    operation: getInventoryItemBySerial,
    pick: (answer: Answer<"getInventoryItemBySerial">) => answer.item,
  },
  title: ({ serial }) => serial,
  chips: (one, reading) => [pieceState(one, reading)],
  blocks: {
    "piece.what-we-know-about-this-piece": { kind: "custom", Component: PieceFacts },
    "piece.orders-that-name-this-piece": {
      kind: "custom",
      Component: PieceOrders,
      framed: true,
    },
    "warranty.warranty-registration": { kind: "custom", Component: Warranty },
  },
};

const setThresholds: FormDialogBinding<Unit | Listed> = {
  kind: "form",
  fields: {
    low: { name: "lowStockThreshold", rules: { min: 0, max: 1_000_000_000 } },
    stop: { name: "stopSellThreshold", rules: { min: 0, max: 1_000_000_000 } },
    max: { name: "maxPerOrder", rules: { min: 1, max: 999 } },
  },
  initial: ({ lowStockThreshold, stopSellThreshold, maxPerOrder }) => ({
    lowStockThreshold,
    stopSellThreshold,
    maxPerOrder,
  }),
  request: ({ lowStockThreshold, stopSellThreshold, maxPerOrder }, _page, unit) => ({
    params: { id: unit.id },
    body: {
      lowStockThreshold: number(lowStockThreshold),
      stopSellThreshold: number(stopSellThreshold),
      maxPerOrder: number(maxPerOrder),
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

/** The product's own unit, which its first variant takes over with its stock. */
const ownUnit = (about: Listed | Units) =>
  "units" in about
    ? about.units.find((one) => one.isImplicit && isLive(one))
    : about.isImplicit
      ? about
      : undefined;

const variantFirst: FormDialogBinding<Listed | Units> = {
  kind: "form",
  values: (about) => ({ count: ownUnit(about)?.quantity ?? 0 }),
  fields: { options: identity.options!, code: identity.code! },
  initial: (about) => ({ optionValues: [{ key: "", value: "" }], code: ownUnit(about)?.code }),
  request: (values, _page, about) => ({
    // From the list of stock, the address does not say which product it is.
    ...("product" in about && about.product ? { params: { entryId: about.product.entryId } } : {}),
    body: {
      optionValues: pairs(values.optionValues),
      ...(text(values.code) ? { code: text(values.code) } : {}),
    } satisfies Body<"createProductVariant">,
  }),
};

const locationNew: FormDialogBinding<unknown> = {
  kind: "form",
  fields: {
    name: { name: "name", rules: { maxLength: 120 } },
    key: {
      name: "key",
      rules: { maxLength: 64, pattern: "^[a-z][a-z0-9_-]*$" },
      errors: ["inventory.location_key_taken"],
    },
  },
  request: ({ key, name }) => ({
    body: { key: text(key), name: text(name) } satisfies Body<"createStockLocation">,
  }),
};

const locationEdit: FormDialogBinding<StockLocation> = {
  kind: "form",
  fields: { name: { name: "name", rules: { maxLength: 120 } }, key: { name: "key" } },
  initial: ({ key, name }) => ({ key, name }),
  request: ({ name }, _page, { id }) => ({
    params: { id },
    body: { name: text(name) } satisfies Body<"updateStockLocation">,
  }),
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
        choice: ({ key, label }: Kind) => ({ value: key, label }),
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

/** Filled from `name` and never from `label`, or a translation would be stored as the name. */
const reason: FormDialogBinding<Reason & { kindLabel?: string }> = {
  kind: "form",
  fields: {
    kind: { name: "kind" },
    key: { name: "key" },
    ...reasonRules,
    active: {
      name: "isActive",
      locked: (about: Reason | undefined, { words }) =>
        about?.isSystem ? words("system-stays-on") : null,
    },
  },
  initial: ({ kind, kindLabel, key, name, sortOrder, isActive }) => ({
    kind: kindLabel ?? kind,
    key,
    name,
    sortOrder,
    isActive,
  }),
  request: ({ name, sortOrder, isActive }, _page, { id, isSystem }) => ({
    params: { id },
    body: {
      name: text(name),
      ...(number(sortOrder) === null ? {} : { sortOrder: number(sortOrder)! }),
      ...(isSystem ? {} : { isActive: isActive === true }),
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
    stockAt,
    locations,
    unit,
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
    "make-the-first-variant": {
      when: (one: Listed) => isLive(one) && one.isImplicit && one.product !== null,
    },
    "first-variant": { when: (about: Units) => ownUnit(about) !== undefined },
    "new-variant": { when: (about: Units) => ownUnit(about) === undefined },
    "retire-variant": retirable,
    edit: live,
    thresholds: live,
    // One kept for a location: the default one has no such button at all.
    retire: {
      when: (one: Unit | StockLocation) =>
        "isDefault" in one ? !one.isDefault && one.retiredAt === null : retirable.when(one),
    },
    "bring-back": {
      when: ({ retiredAt }: StockLocation) => retiredAt !== null,
      request: ({ id }: StockLocation) => ({
        params: { id },
        body: { retired: false } satisfies Body<"updateStockLocation">,
      }),
      undo: ({ id }: StockLocation) => ({
        params: { id },
        body: { retired: true } satisfies Body<"updateStockLocation">,
      }),
    },
    "this-piece-s-unit-2": {
      href: ({ productUnitId }: Piece) =>
        `/commerce/inventory/units/${encodeURIComponent(productUnitId)}`,
    },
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
    transferFrom: { kind: "custom", Component: TransferFromDialog },
    locationNew,
    locationEdit,
    locationRetire: {
      kind: "confirm",
      request: ({ id }: StockLocation) => ({
        params: { id },
        body: { retired: true } satisfies Body<"updateStockLocation">,
      }),
      refusals: {
        "inventory.location_holds_stock": "locationHoldsStock",
        "inventory.location_being_counted": "locationCounted",
      },
    },
    locationHoldsStock: { kind: "custom", Component: LocationHoldsStockDialog },
    locationCounted: { kind: "custom", Component: LocationCountedDialog },
    stocktakeOverlap: { kind: "custom", Component: StocktakeOverlapDialog },
    variantFirst,
    thresholds: setThresholds,
    retire: { kind: "custom", Component: RetireDialog },
    variant,
    optionImages: { kind: "custom", Component: OptionPicturesDialog },
    openStocktake: { kind: "custom", Component: OpenStocktakeDialog },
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
          errors: ["inventory.item_not_found", "inventory.serial_in_several_organizations"],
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
