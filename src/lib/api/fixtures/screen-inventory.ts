import {
  abandonStocktake,
  completeStocktake,
  createProductVariant,
  createStockLocation,
  createStockReason,
  deleteStockReason,
  getInventoryItemBySerial,
  getInventoryItemWarranty,
  getStocktake,
  listMovementKinds,
  listProductOptionImages,
  listProductUnitLocations,
  listProductUnitMovements,
  listProductUnits,
  listStock,
  listStockLocations,
  listStockReasons,
  listStocktakeLines,
  listStocktakes,
  openStocktake,
  recordProductUnitMovement,
  recordStocktakeCounts,
  retireProductUnit,
  setProductOptionImages,
  setProductUnitThresholds,
  transferProductUnitStock,
  updateProductUnit,
  updateStockLocation,
  updateStockReason,
} from "../generated/quarkino-operations.ts";
import type { Answer } from "../shapes.ts";
import type { RawResponse } from "../transport.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Listed = Answer<"listStock">["units"][number];
type Unit = Answer<"listProductUnits">["units"][number];
type Reason = Answer<"listStockReasons">["reasons"][number];
type StockLocation = Answer<"listStockLocations">["locations"][number];
type Movement = Answer<"listProductUnitMovements">["movements"][number];
type Stocktake = Answer<"getStocktake">["stocktake"];
type Line = Answer<"listStocktakeLines">["lines"][number];
type Pictured = Answer<"listProductOptionImages">["optionImages"][number];
type Asset = Pictured["images"][number];

/** Read by the entries too, which answer for a product by its id. */
export const PRODUCTS: Record<string, string> = {
  ent_shirt: "Cotton T-shirt",
  ent_mug: "Ceramic mug",
  ent_headphones: "Wireless headphones",
};

const listed = (
  id: string,
  entryId: string | null,
  own: Partial<Listed> & Pick<Listed, "code" | "quantity" | "position">,
): Listed => ({
  id,
  availability: own.quantity > 0 ? "in_stock" : "sold",
  heightMm: null,
  isImplicit: false,
  lengthMm: null,
  lowStockThreshold: null,
  maxPerOrder: null,
  organizationId: "org_sample",
  quantityAtLocation: null,
  optionValues: {},
  product: entryId === null ? null : { entryId, title: PRODUCTS[entryId]! },
  retiredAt: null,
  saleFrom: null,
  saleTo: null,
  stopSellThreshold: null,
  tracksQuantity: true,
  weightGrams: null,
  widthMm: null,
  ...own,
});

const box = { weightGrams: 230, lengthMm: 300, widthMm: 250, heightMm: 30 };

const seedUnits = (): Listed[] => [
  listed("unit_s", "ent_shirt", {
    code: "TS-BLK-S",
    quantity: 2,
    position: 0,
    optionValues: { size: "S", colour: "black" },
    lowStockThreshold: 5,
    stopSellThreshold: 0,
    ...box,
  }),
  listed("unit_m", "ent_shirt", {
    code: "TS-BLK-M",
    quantity: 0,
    position: 1,
    optionValues: { size: "M", colour: "black" },
    lowStockThreshold: 5,
    stopSellThreshold: 0,
    ...box,
  }),
  listed("unit_xl", "ent_shirt", {
    code: "TS-BLK-XL",
    quantity: 2,
    position: 2,
    availability: "sold",
    optionValues: { size: "XL", colour: "black" },
    retiredAt: "2026-11-23T09:00:00.000Z",
  }),
  listed("unit_mug", "ent_mug", {
    code: "MUG-01",
    quantity: 3,
    position: 0,
    isImplicit: true,
    lowStockThreshold: 10,
    stopSellThreshold: 2,
    saleTo: "2027-03-20",
  }),
  listed("unit_headphones", "ent_headphones", {
    code: "HP-WHT",
    quantity: 5,
    position: 0,
    availability: "reserved",
    optionValues: { colour: "white" },
  }),
  listed("unit_gone", null, { code: "OLD-221", quantity: 7, position: 0 }),
];

type Kind = Answer<"listMovementKinds">["kinds"][number];
const kind = (key: string, sign: Kind["sign"], label: string, meaning: string): Kind => ({
  key,
  sign,
  label,
  labelKey: `inventory.kind.${key}`,
  meaning,
  meaningKey: `inventory.kind.${key}.meaning`,
});

const KINDS: Kind[] = [
  kind("stock_in", "in", "Stock in", "Stock arrived."),
  kind("sold_out", "out", "Sold", "A sale took it."),
  kind("returned_in", "in", "Returned by a customer", "A sale was undone."),
  kind("returned_to_supplier", "out", "Returned to the supplier", "It went back to the supplier."),
  kind("written_off", "out", "Written off", "It is lost or broken."),
  kind("adjustment", "either", "Adjustment", "The figure was wrong."),
];

const reason = (
  key: string,
  kind: string,
  name: string,
  sortOrder: number,
  isSystem = true,
  isActive = true,
): Reason => ({
  id: `rsn_${key}`,
  key,
  kind,
  name,
  label: name,
  labelKey: isSystem ? `inventory.reason.${key}` : null,
  sortOrder,
  isSystem,
  isActive,
});

const seedReasons = (): Reason[] => [
  reason("delivery", "stock_in", "Delivery", 1),
  reason("sale", "sold_out", "Sale", 0),
  reason("damaged", "written_off", "Damaged", 0),
  reason("water_damage", "written_off", "Water damage", 3, false),
  reason("show_sample", "written_off", "Show sample", 4, false, false),
  reason("reconciliation", "adjustment", "Reconciliation", 0),
  reason("correction", "adjustment", "Manual correction", 1),
  reason("transfer", "adjustment", "Transfer between locations", 9),
  reason("opening_balance", "stock_in", "Opening balance", 8),
];

const person = (id: string, displayName: string) => ({
  id,
  displayName,
  avatarUrl: null,
  deleted: false,
});

const place = (
  id: string,
  key: string,
  name: string,
  own: Partial<StockLocation> = {},
): StockLocation => ({
  id,
  key,
  name,
  isDefault: false,
  organizationId: "org_root",
  retiredAt: null,
  ...own,
});
/** The default first, as the server orders them. */
const seedPlaces = (): StockLocation[] => [
  place("loc_main", "main", "Main warehouse", { isDefault: true }),
  place("loc_shop", "shop", "Shop floor"),
  place("loc_fair", "fair-stand", "Fair stand", { retiredAt: "2026-11-03T09:00:00.000Z" }),
];
const named = ({ id, key, name }: StockLocation) => ({ id, key, name });
const MAIN = named(seedPlaces()[0]!);

const seedStocktakes = (): Stocktake[] => [
  {
    id: "stk_back",
    note: "Back room",
    state: "OPEN",
    lines: 3,
    linesCounted: 2,
    linesAdjusted: 0,
    location: MAIN,
    openedAt: "2026-12-19T06:42:00.000Z",
    openedBy: person("usr_sara", "Sara Mohammadi"),
    completedAt: null,
    closedBy: null,
  },
  {
    id: "stk_november",
    note: "November count",
    state: "COMPLETED",
    lines: 1,
    linesCounted: 1,
    linesAdjusted: 1,
    location: null,
    openedAt: "2026-11-22T06:00:00.000Z",
    openedBy: person("usr_sara", "Sara Mohammadi"),
    completedAt: "2026-11-23T06:00:00.000Z",
    closedBy: person("usr_amir", "Amir Kazemi"),
  },
  {
    id: "stk_shelf",
    note: null,
    state: "ABANDONED",
    lines: 0,
    linesCounted: 0,
    linesAdjusted: 0,
    location: MAIN,
    openedAt: "2026-11-11T06:00:00.000Z",
    openedBy: person("usr_ali", "Ali Nouri"),
    completedAt: null,
    closedBy: null,
  },
];

const lineOf = (unit: Listed, at: string, own: Partial<Line> = {}): Line => ({
  id: `line_${unit.id}`,
  productUnitId: unit.id,
  inventoryItemId: null,
  product: unit.product,
  code: unit.code,
  optionValues: unit.optionValues,
  expectedAtSnapshot: unit.quantity,
  snapshotAt: at,
  countedQuantity: null,
  countedAt: null,
  movedSinceSnapshot: null,
  adjustment: null,
  movementId: null,
  discrepancy: null,
  note: null,
  ...own,
});

const picture = (id: string, originalName: string): Asset => ({
  id,
  kind: "IMAGE",
  mimeType: "image/webp",
  isPrivate: false,
  sizeBytes: 48_000,
  originalName,
  altText: {},
  title: {},
  caption: {},
  url: `/media/${id}`,
  variants: {},
  poster: null,
  createdAt: "2026-10-01T08:00:00.000Z",
});

const LIBRARY = [
  picture("med_front", "tshirt-black-front.jpg"),
  picture("med_back", "tshirt-black-back.jpg"),
  picture("med_worn", "tshirt-black-worn.jpg"),
];

export function inventoryAnswers(): FixtureAnswer[] {
  let units = seedUnits();
  let reasons = seedReasons();
  let stocktakes = seedStocktakes();
  const pictures: Record<string, Pictured[]> = {
    ent_shirt: [{ option: "colour", value: "black", images: LIBRARY.slice(0, 2) }],
  };
  const lines: Record<string, Line[]> = {
    stk_back: [
      lineOf(units[0]!, "2026-12-19T06:42:00.000Z", {
        countedQuantity: 1,
        countedAt: "2026-12-19T07:34:00.000Z",
        note: "One in the returns box",
      }),
      lineOf(units[3]!, "2026-12-19T06:42:00.000Z", {
        countedQuantity: 3,
        countedAt: "2026-12-19T07:40:00.000Z",
      }),
      lineOf(units[4]!, "2026-12-19T06:42:00.000Z"),
    ],
    stk_november: [
      lineOf(units[3]!, "2026-11-22T06:00:00.000Z", {
        expectedAtSnapshot: 5,
        countedQuantity: 3,
        countedAt: "2026-11-22T08:00:00.000Z",
        movedSinceSnapshot: 0,
        adjustment: -2,
        movementId: "mov_1",
      }),
    ],
  };

  const missing = (what: string) => refuse(404, "NOT_FOUND", `${what}.not_found`, "Not found.");
  const conflict = (key: string, message: string) => refuse(409, "CONFLICT", key, message);
  const unprocessable = (key: string, message: string) =>
    refuse(422, "UNPROCESSABLE_ENTITY", key, message);
  /** A refusal about one field, in the envelope core sends it in. */
  const invalid = (field: string, key: string, message: string): RawResponse => ({
    ok: false,
    status: 422,
    body: {
      error: { code: "VALIDATION_FAILED", key, message, details: { fields: { [field]: message } } },
    },
  });

  let places = seedPlaces();
  /** What each location holds of a unit: all of it in the default one, until it is moved. */
  const held = new Map<string, Record<string, number>>();
  const holding = (unit: Listed) => {
    const known = held.get(unit.id) ?? { loc_main: unit.quantity };
    held.set(unit.id, known);
    return known;
  };
  const heldAt = (unit: Listed, id: string) => holding(unit)[id] ?? 0;
  const move = (unit: Listed, id: string, quantity: number) => {
    holding(unit)[id] = heldAt(unit, id) + quantity;
  };

  /** The lines of each unit's ledger, newest first. Its first is what it started with. */
  const ledger = new Map<string, Movement[]>();
  let written = 0;
  const line = (
    reasonKey: string,
    quantity: number,
    at: StockLocation,
    own: Partial<Movement> = {},
  ): Movement => {
    const why = reasons.find(({ key }) => key === reasonKey)!;
    return {
      id: `mov_${++written}`,
      kind: why.kind,
      quantity,
      reason: { key: why.key, name: why.name, label: why.label, labelKey: why.labelKey },
      location: named(at),
      actor: person("usr_sara", "Sara Mohammadi"),
      documentId: null,
      documentType: null,
      inventoryItemId: null,
      note: null,
      occurredAt: "2026-12-20T08:00:00.000Z",
      ...own,
    };
  };
  const linesOf = (unit: Listed) => {
    const known = ledger.get(unit.id) ?? [
      line("sale", -1, places[0]!, {
        actor: null,
        documentType: "reservation",
        documentId: "res_1",
        occurredAt: "2026-12-19T12:00:00.000Z",
      }),
      line("opening_balance", unit.quantity + 1, places[0]!, {
        actor: null,
        occurredAt: "2026-11-22T08:00:00.000Z",
      }),
    ];
    ledger.set(unit.id, known);
    return known;
  };

  /** The unit as every answer but the list has it: without its product. */
  const alone = ({ product: _product, quantityAtLocation: _held, ...unit }: Listed): Unit => unit;
  const change = (id: string | undefined, next: (unit: Listed) => Listed) => {
    const found = units.find((unit) => unit.id === id);
    if (!found) return null;
    const changed = next(found);
    units = units.map((unit) => (unit === found ? changed : unit));
    return changed;
  };
  const answerUnit = (unit: Listed | null, status = 200) =>
    unit ? ok({ unit: alone(unit) }, status) : missing("inventory.unit");

  const changeStocktake = (id: string | undefined, next: Partial<Stocktake>) => {
    stocktakes = stocktakes.map((one) => (one.id === id ? { ...one, ...next } : one));
    return stocktakes.find((one) => one.id === id)!;
  };
  /** The stocktake, where it can still be written to. */
  const open = (id: string | undefined) => {
    const found = stocktakes.find((one) => one.id === id);
    if (!found) return { refused: missing("inventory.stocktake") };
    return found.state === "OPEN"
      ? { found }
      : { refused: conflict("inventory.stocktake_closed", "This stocktake is already closed.") };
  };

  return [
    [
      listStockLocations,
      ({ query }) =>
        ok({
          locations: places.filter(
            ({ retiredAt }) => query.includeRetired === "true" || retiredAt === null,
          ),
        }),
    ],
    [
      createStockLocation,
      ({ body }) => {
        const { key, name } = body as Pick<StockLocation, "key" | "name">;
        if (places.some((one) => one.key === key))
          return conflict(
            "inventory.location_key_taken",
            `Another location already uses the key "${key}".`,
          );
        const location = place(`loc_new_${places.length}`, key, name);
        places = [...places, location];
        return ok({ location }, 201);
      },
    ],
    [
      updateStockLocation,
      ({ params, body }) => {
        const found = places.find(({ id }) => id === params.id);
        if (!found) return missing("inventory.location");
        const { name = found.name, retired } = body as { name?: string; retired?: boolean };
        if (retired) {
          const holds = units.filter((unit) => heldAt(unit, found.id) !== 0).length;
          if (found.isDefault)
            return conflict("inventory.location_is_the_default", "It is the default location.");
          if (holds > 0)
            return refuse(
              409,
              "CONFLICT",
              "inventory.location_holds_stock",
              `This location still holds stock of ${holds} item(s). Move it to another location first.`,
              { units: holds },
            );
          if (
            stocktakes.some(({ location, state }) => state === "OPEN" && location?.id === found.id)
          )
            return conflict(
              "inventory.location_being_counted",
              "This location is being counted. Close the count first.",
            );
        }
        const location = {
          ...found,
          name,
          retiredAt:
            retired === undefined ? found.retiredAt : retired ? "2026-12-20T08:00:00.000Z" : null,
        };
        places = places.map((one) => (one === found ? location : one));
        return ok({ location });
      },
    ],
    [
      listProductUnitLocations,
      ({ params }) => {
        const found = units.find((unit) => unit.id === params.id);
        if (!found) return missing("inventory.unit");
        return ok({
          productUnitId: found.id,
          locations: places
            .filter(({ id, retiredAt }) => retiredAt === null || heldAt(found, id) !== 0)
            .map(({ organizationId: _own, ...one }) => ({
              ...one,
              quantity: heldAt(found, one.id),
            })),
        } satisfies Answer<"listProductUnitLocations">);
      },
    ],
    [
      listProductUnitMovements,
      (request) => {
        const found = units.find((unit) => unit.id === request.params.id);
        if (!found) return missing("inventory.unit");
        const all = linesOf(found);
        const answer = paged(
          "movements",
          all.filter(
            ({ reason: { key } }) => !request.query.reasonKey || request.query.reasonKey === key,
          ),
          { ...request, query: { ...request.query, sort: request.query.sort ?? "-occurredAt" } },
        );
        return {
          ...answer,
          body: {
            ...(answer.body as object),
            balance: all.reduce((sum, { quantity }) => sum + quantity, 0),
          },
        };
      },
    ],
    [
      listStock,
      (request) => {
        const { ids, stock, includeRetired, locationId } = request.query;
        const seen = locationId
          ? units.map((unit) => ({ ...unit, quantityAtLocation: heldAt(unit, locationId) }))
          : units;
        const asked = seen.filter(
          (unit) =>
            (!ids || ids.split(",").includes(unit.id)) &&
            (!locationId || unit.quantityAtLocation !== 0) &&
            (includeRetired === "true" || !unit.retiredAt) &&
            (stock !== "out" || unit.quantity === 0) &&
            (stock !== "low" ||
              (unit.lowStockThreshold !== null && unit.quantity <= unit.lowStockThreshold)),
        );
        return paged("units", asked, {
          ...request,
          query: { ...request.query, sort: request.query.sort ?? "quantity" },
        });
      },
    ],
    [
      listProductUnits,
      ({ params }) => {
        if (!PRODUCTS[params.entryId!]) return missing("inventory.product");
        return ok({
          units: units.filter(({ product }) => product?.entryId === params.entryId).map(alone),
        });
      },
    ],
    [
      createProductVariant,
      ({ params, body }) => {
        const own = units.filter(({ product }) => product?.entryId === params.entryId);
        const { optionValues } = body as Pick<Unit, "optionValues">;
        const same = (unit: Listed) =>
          !unit.retiredAt &&
          Object.entries(optionValues).every(([key, value]) => unit.optionValues[key] === value);
        if (own.some(same))
          return conflict("inventory.variant_exists", "The product already has that combination.");
        const made = listed(`unit_new_${units.length}`, params.entryId!, {
          code: null,
          position: own.length,
          ...(body as Partial<Unit>),
          quantity: 0,
          availability: "sold",
        });
        units = [...units, made];
        return answerUnit(made, 201);
      },
    ],
    [
      updateProductUnit,
      ({ params, body }) => {
        const taken = units.some((unit) => unit.id !== params.id && unit.code === body.code);
        if (body.code && taken)
          return conflict("inventory.code_taken", "Another unit carries this code.");
        return answerUnit(change(params.id, (unit) => ({ ...unit, ...(body as Partial<Unit>) })));
      },
    ],
    [
      recordProductUnitMovement,
      ({ params, body }) => {
        const {
          quantity,
          reasonKey,
          note = null,
          stockLocationId = "loc_main",
        } = body as {
          quantity: number;
          reasonKey: string;
          note?: string | null;
          stockLocationId?: string;
        };
        if (!reasons.some(({ key, isActive }) => key === reasonKey && isActive))
          return unprocessable("inventory.reason_not_declared", "There is no such reason.");
        const found = units.find((unit) => unit.id === params.id);
        if (found && found.quantity + quantity < 0)
          return unprocessable("inventory.stock_below_zero", "The unit does not have that many.");
        const at = places.find(({ id }) => id === stockLocationId);
        if (!at)
          return refuse(404, "NOT_FOUND", "inventory.location_not_found", "No such location.");
        if (found) {
          if (quantity < 0 && heldAt(found, at.id) + quantity < 0)
            return invalid(
              "stockLocationId",
              "inventory.location_holds_less",
              "That location holds less than that. Choose the one the stock leaves.",
            );
          linesOf(found);
          move(found, at.id, quantity);
          ledger.set(found.id, [line(reasonKey, quantity, at, { note }), ...linesOf(found)]);
        }
        const moved = change(params.id, (unit) => ({
          ...unit,
          quantity: unit.quantity + quantity,
          availability: unit.quantity + quantity > 0 ? "in_stock" : "sold",
        }));
        return answerUnit(moved, 201);
      },
    ],
    [
      transferProductUnitStock,
      ({ body }) => {
        const { productUnitId, fromLocationId, toLocationId, quantity } = body as {
          productUnitId: string;
          fromLocationId: string;
          toLocationId: string;
          quantity: number;
        };
        if (fromLocationId === toLocationId)
          return invalid(
            "toLocationId",
            "common.validation_failed",
            "The two are the same location.",
          );
        const found = units.find((unit) => unit.id === productUnitId);
        if (!found)
          return refuse(404, "NOT_FOUND", "inventory.unit_not_found", "There is no such unit.");
        const from = places.find(({ id }) => id === fromLocationId);
        const to = places.find(({ id }) => id === toLocationId);
        if (!from || !to)
          return refuse(404, "NOT_FOUND", "inventory.location_not_found", "No such location.");
        if (to.retiredAt)
          return conflict(
            "inventory.location_retired",
            "That location is no longer used. Choose another.",
          );
        if (heldAt(found, from.id) < quantity)
          return invalid(
            "quantity",
            "inventory.stock_below_zero",
            "That would take stock below nought.",
          );
        const document = { documentType: "stock_transfer", documentId: "trf_1" };
        const lines = [
          line("transfer", quantity, to, document),
          line("transfer", -quantity, from, document),
          ...linesOf(found),
        ];
        ledger.set(found.id, lines);
        move(found, from.id, -quantity);
        move(found, to.id, quantity);
        return ok(
          {
            transfer: {
              id: `trf_${productUnitId}_${quantity}`,
              productUnitId,
              fromLocationId,
              toLocationId,
              quantity,
              balances: { from: heldAt(found, from.id), to: heldAt(found, to.id) },
            },
          },
          201,
        );
      },
    ],
    [
      setProductUnitThresholds,
      ({ params, body }) => {
        const { lowStockThreshold: low, stopSellThreshold: stop } = body as Pick<
          Unit,
          "lowStockThreshold" | "stopSellThreshold"
        >;
        if (low !== null && stop !== null && stop > low) {
          return unprocessable(
            "inventory.stop_sell_above_low_stock",
            "The stop cannot be above the warning.",
          );
        }
        return answerUnit(
          change(params.id, (unit) => ({
            ...unit,
            lowStockThreshold: low,
            stopSellThreshold: stop,
          })),
        );
      },
    ],
    [
      retireProductUnit,
      ({ params }) => {
        const found = units.find((unit) => unit.id === params.id);
        if (found?.isImplicit || found?.retiredAt)
          return conflict("inventory.not_retirable", "This unit cannot be retired.");
        return answerUnit(
          change(params.id, (unit) => ({
            ...unit,
            availability: "sold",
            retiredAt: "2026-12-20T08:00:00.000Z",
          })),
        );
      },
    ],
    [
      listProductOptionImages,
      ({ params }) => ok({ optionImages: pictures[params.entryId!] ?? [] }),
    ],
    [
      setProductOptionImages,
      ({ params, body }) => {
        const { option, value, assetIds } = body as {
          option: string;
          value: string;
          assetIds: string[];
        };
        const rest = (pictures[params.entryId!] ?? []).filter(
          (one) => one.option !== option || one.value !== value,
        );
        const images = assetIds.map(
          (id) => LIBRARY.find((one) => one.id === id) ?? picture(id, id),
        );
        pictures[params.entryId!] = images.length > 0 ? [...rest, { option, value, images }] : rest;
        return ok({ optionImages: pictures[params.entryId!] });
      },
    ],
    [listMovementKinds, () => ok({ kinds: KINDS })],
    [
      listStockReasons,
      ({ query }) =>
        ok({
          reasons: reasons.filter(
            ({ isActive, kind }) =>
              (isActive || query.includeInactive === "true") &&
              (!query.kind || query.kind === kind),
          ),
        }),
    ],
    [
      createStockReason,
      ({ body }) => {
        const { key, kind, name, sortOrder = 0, isActive = true } = body as Reason;
        if (reasons.some((one) => one.key === key))
          return conflict("inventory.reason_key_taken", "There is already a reason with this key.");
        const made = reason(key, kind, name, sortOrder, false, isActive);
        reasons = [...reasons, made];
        return ok({ reason: made }, 201);
      },
    ],
    [
      updateStockReason,
      ({ params, body }) => {
        const found = reasons.find(({ id }) => id === params.id);
        if (!found) return missing("inventory.reason");
        const next = { ...found, ...(body as Partial<Reason>) };
        reasons = reasons.map((one) => (one === found ? next : one));
        return ok({ reason: next });
      },
    ],
    [
      deleteStockReason,
      ({ params }) => {
        const found = reasons.find(({ id }) => id === params.id);
        if (!found) return missing("inventory.reason");
        if (found.isSystem || found.key === "water_damage")
          return conflict(
            "inventory.reason_in_use",
            "A movement gives this reason. Switch it off.",
          );
        reasons = reasons.filter((one) => one !== found);
        return ok(null, 204);
      },
    ],
    [
      listStocktakes,
      (request) =>
        paged(
          "stocktakes",
          stocktakes.filter(({ state }) => !request.query.state || request.query.state === state),
          { ...request, query: { ...request.query, sort: request.query.sort ?? "-openedAt" } },
        ),
    ],
    [
      openStocktake,
      ({ body }) => {
        const {
          note = null,
          productUnitIds,
          stockLocationId = "loc_main",
        } = body as {
          note?: string | null;
          stockLocationId?: string;
          productUnitIds?: string[];
        };
        const counted = units.filter(
          (unit) =>
            unit.tracksQuantity &&
            !unit.retiredAt &&
            (!productUnitIds || productUnitIds.includes(unit.id)),
        );
        if (counted.length === 0) {
          return unprocessable(
            "inventory.stocktake_nothing_to_count",
            "None of these units has its quantity counted.",
          );
        }
        const where = places.find(({ id: own }) => own === stockLocationId);
        if (!where) return missing("inventory.location");
        const id = `stk_new_${stocktakes.length}`;
        const at = "2026-12-20T08:00:00.000Z";
        const made: Stocktake = {
          id,
          note,
          state: "OPEN",
          lines: counted.length,
          linesCounted: 0,
          linesAdjusted: 0,
          location: named(where),
          openedAt: at,
          openedBy: person("usr_sara", "Sara Mohammadi"),
          completedAt: null,
          closedBy: null,
        };
        stocktakes = [made, ...stocktakes];
        lines[id] = counted.map((unit) => lineOf(unit, at));
        return ok({ stocktake: made }, 201);
      },
    ],
    [
      getStocktake,
      ({ params }) => {
        const found = stocktakes.find(({ id }) => id === params.id);
        return found ? ok({ stocktake: found }) : missing("inventory.stocktake");
      },
    ],
    [
      listStocktakeLines,
      (request) => {
        const { counted } = request.query;
        const own = (lines[request.params.id!] ?? []).filter(
          ({ countedAt }) => !counted || (counted === "true") === (countedAt !== null),
        );
        return paged("lines", own, request);
      },
    ],
    [
      recordStocktakeCounts,
      ({ params, body }) => {
        const { found, refused } = open(params.id);
        if (!found) return refused!;
        const { counts } = body as {
          counts: { productUnitId: string; countedQuantity: number; note?: string | null }[];
        };
        const own = lines[found.id] ?? [];
        if (counts.some((count) => !own.some((one) => one.productUnitId === count.productUnitId))) {
          return refuse(
            422,
            "VALIDATION_FAILED",
            "inventory.stocktake_line_not_in_count",
            "That is not part of this stocktake.",
            {
              lines: counts
                .filter((count) => !own.some((one) => one.productUnitId === count.productUnitId))
                .map(({ productUnitId }) => ({ productUnitId, inventoryItemId: null })),
            },
          );
        }
        lines[found.id] = own.map((one) => {
          const count = counts.find(({ productUnitId }) => productUnitId === one.productUnitId);
          return count
            ? {
                ...one,
                countedQuantity: count.countedQuantity,
                countedAt: "2026-12-20T08:00:00.000Z",
                note: count.note ?? null,
              }
            : one;
        });
        const linesCounted = lines[found.id]!.filter(({ countedAt }) => countedAt).length;
        return ok({
          recorded: counts.length,
          stocktake: changeStocktake(found.id, { linesCounted }),
        });
      },
    ],
    [
      completeStocktake,
      ({ params }) => {
        const { found, refused } = open(params.id);
        if (!found) return refused!;
        lines[found.id] = (lines[found.id] ?? []).map((one) =>
          one.countedQuantity === null
            ? one
            : {
                ...one,
                movedSinceSnapshot: 0,
                adjustment: one.countedQuantity - one.expectedAtSnapshot,
              },
        );
        const linesAdjusted = lines[found.id]!.filter(({ adjustment }) => adjustment).length;
        const closed = changeStocktake(found.id, {
          state: "COMPLETED",
          linesAdjusted,
          completedAt: "2026-12-20T09:00:00.000Z",
          closedBy: person("usr_amir", "Amir Kazemi"),
        });
        return ok({ stocktake: closed });
      },
    ],
    [
      abandonStocktake,
      ({ params }) => {
        const { found, refused } = open(params.id);
        return found
          ? ok({ stocktake: changeStocktake(found.id, { state: "ABANDONED" }) })
          : refused!;
      },
    ],
    [
      getInventoryItemBySerial,
      ({ params }) => {
        if (params.serial !== "SN-4821-7730")
          return refuse(404, "NOT_FOUND", "inventory.item_not_found", "There is no such piece.");
        const item: Answer<"getInventoryItemBySerial">["item"] = {
          id: "itm_1",
          serial: "SN-4821-7730",
          state: "SOLD",
          condition: "new",
          acquiredAt: "2026-10-06T00:00:00.000Z",
          acquisitionCostMinor: 6200,
          acquisitionCurrencyCode: "EUR",
          note: null,
          productUnitId: "unit_headphones",
          productUnit: { code: "HP-WHT", translationGroupId: "grp_headphones" },
          orderLines: [
            {
              id: "orl_1",
              orderId: "ord_1",
              order: { orderNumber: "QK-10377", createdAt: "2026-11-22T10:00:00.000Z" },
            },
          ],
        };
        return ok({ item });
      },
    ],
    [
      getInventoryItemWarranty,
      ({ params }) => {
        if (params.serial !== "SN-4821-7730") return missing("inventory.warranty");
        const warranty: Answer<"getInventoryItemWarranty">["warranty"] = {
          id: "war_1",
          email: "negar@example.com",
          orderId: "ord_1",
          months: 12,
          startsAt: "2026-11-23T00:00:00.000Z",
          endsAt: "2027-11-23T00:00:00.000Z",
          registeredAt: "2026-11-26T00:00:00.000Z",
        };
        return ok({ warranty });
      },
    ],
    // What the page asks of the entries and of the library, and no more of either.
  ];
}
