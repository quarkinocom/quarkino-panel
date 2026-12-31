import {
  getDivision,
  listDivisions,
  searchDivisions,
  updateDivision,
} from "@/lib/api/generated/quarkino-operations";
import { localeNames, locales } from "@/i18n/config";
import type { Answer, Body, Row } from "@/lib/api/shapes";
import type { FormValues } from "@/lib/forms/types";
import type {
  Chip,
  FieldBinding,
  FieldBindings,
  FormBinding,
  FormDialogBinding,
  ListBinding,
  PageBinding,
  Reading,
  RecordBinding,
  TableBlockBinding,
} from "@/lib/pages/binding";

import {
  depthOf,
  divisionAt,
  isImported,
  isLevel,
  isRetired,
  LEVELS,
  levelName,
  pathOf,
  placeName,
  retiredChip,
  thisDivision,
} from "./places";
import type { Division, Level, Place } from "./places";
import {
  AdoptPackDialog,
  Ancestors,
  DeleteRefusedDialog,
  DivisionsPage,
  ExportPlacesDialog,
  InstallPackDialog,
  PackDialog,
  PlaceHistory,
  ReorderDialog,
  UninstallPackDialog,
  UpdatePackDialog,
} from "./lazy";

type Found = Row<"searchDivisions", "divisions">;

const levelAndState = (place: Place, reading: Reading): Chip[] => [
  { label: levelName(place.level, reading), tone: "info" },
  ...(isRetired(place) ? [retiredChip(reading)] : []),
];

const search: ListBinding<Found> = {
  kind: "list",
  operation: searchDivisions,
  needsSearch: "search-first",
  rowId: (place) => place.id,
  rowName: placeName,
  rowParams: ({ id }) => ({ id }),
  filters: {
    level: {
      key: "level",
      options: (reading) =>
        LEVELS.map((level) => ({ value: level, label: levelName(level, reading) })),
    },
    retired: {
      key: "isActive",
      options: ({ words }) => [
        { value: "false", label: words("only-retired") },
        { value: "true", label: words("only-active") },
      ],
    },
  },
  columns: {
    name: {
      value: (place) => ({
        title: placeName(place),
        subtitle: pathOf(place.ancestors),
      }),
    },
    lv: { value: levelAndState },
    iso: { value: (place) => place.isoCode },
    cc: { value: (place) => place.countryCode },
  },
};

const inside: TableBlockBinding<Place> = {
  kind: "table",
  operation: listDivisions,
  query: ({ id }) => ({ filters: { parentId: id }, sort: [{ field: "sortOrder", dir: "asc" }] }),
  rowId: (place) => place.id,
  rowName: placeName,
  rowParams: ({ id }) => ({ id }),
  empty: "nothing-inside",
  columns: {
    // The server counts from nought, and a person from one.
    o: { value: (place) => place.sortOrder + 1, sort: "sortOrder" },
    n: {
      value: (place, { words }) => ({
        title: placeName(place),
        subtitle: isRetired(place) ? words("retired") : null,
      }),
      sort: "name",
    },
    lv: {
      value: (place, reading) => ({ label: levelName(place.level, reading), tone: "neutral" }),
    },
  },
};

/** What a place is called in one language. */
interface PlaceNamed {
  id: string;
  locale: string;
  name: string;
}

const names: TableBlockBinding<PlaceNamed> = {
  kind: "table",
  operation: getDivision,
  pick: ({ division: { id, translations } }: Answer<"getDivision">) =>
    Object.entries(translations ?? {}).map(([locale, name]) => ({ id, locale, name })),
  rowId: ({ locale }) => locale,
  rowName: ({ name }) => name,
  empty: "no-names",
  columns: { l: { value: ({ locale }) => locale }, n: { value: ({ name }) => name } },
};

/** Six places after the point: about the width of a hand, and all a map needs. */
const coordinate = (value: number | null | undefined, { locale }: Reading) =>
  value === null || value === undefined
    ? null
    : new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(value);

const detail: RecordBinding<Division> = {
  kind: "record",
  source: thisDivision,
  title: placeName,
  subtitle: (division) => pathOf(division.ancestors),
  chips: (division, reading) => [
    ...levelAndState(division, reading),
    ...(division.childCount
      ? [
          {
            label: reading.words("inside-count", { count: division.childCount }),
            tone: "neutral" as const,
          },
        ]
      : []),
  ],
  blocks: {
    "overview.details": {
      kind: "fields",
      rows: {
        name: { value: (division: Division) => placeName(division) },
        "base-name": { value: (division: Division) => division.name },
        level: { value: (division: Division, reading) => levelName(division.level, reading) },
        "country-code": { value: (division: Division) => division.countryCode },
        "iso-code": { value: (division: Division) => division.isoCode },
        latitude: {
          value: (division: Division, reading) => coordinate(division.latitude, reading),
        },
        longitude: {
          value: (division: Division, reading) => coordinate(division.longitude, reading),
        },
        "where-it-came-from": {
          value: ({ packKey, sourceKey }: Division, { words }) =>
            words(packKey ? "from-pack" : isImported(sourceKey) ? "from-file" : "from-hand"),
        },
        pack: { value: (division: Division) => division.packKey },
        "source-key": { value: (division: Division) => division.sourceKey },
      },
    },
    "overview.inside": inside,
    "overview.ancestors": { kind: "custom", Component: Ancestors, framed: true },
    "names.name-per-language": names,
    "history.timeline": { kind: "custom", Component: PlaceHistory },
  },
};

const optionOf = (place: Place & { ancestors?: Division["ancestors"] }, reading: Reading) => {
  const own = reading.words("node", {
    name: placeName(place),
    level: levelName(place.level, reading),
  });
  const above = pathOf(place.ancestors ?? []);
  return { value: place.id, label: above ? `${own} · ${above}` : own };
};

/** Any place in the tree, found by its name. */
const parent: FieldBinding = {
  name: "parentId",
  errors: ["geo.parent_not_found", "geo.cycle", "geo.too_deep"],
  choices: {
    operation: searchDivisions,
    search: {
      first: {
        operation: listDivisions,
        query: () => ({ sort: [{ field: "depth", dir: "asc" }] }),
      },
    },
    // A place cannot go inside itself, or inside something it holds.
    choice: (place: Found, page, _about, reading) =>
      place.id === page.id || (place.ancestors ?? []).some(({ id }) => id === page.id)
        ? null
        : optionOf(place, reading),
  },
};

const shared: FieldBindings = {
  name: { name: "name", rules: { maxLength: 200 }, errors: ["geo.sibling_name_taken"] },
  cc: {
    name: "countryCode",
    rules: { minLength: 2, maxLength: 2 },
    errors: ["geo.country_code_required", "geo.country_unknown", "geo.country_code_not_allowed"],
  },
  iso: { name: "isoCode", rules: { maxLength: 12 } },
  lat: { name: "latitude", rules: { min: -90, max: 90 } },
  lng: { name: "longitude", rules: { min: -180, max: 180 } },
};

/** An empty box is "none", and `null` is how the contract says it. */
function changes(values: FormValues) {
  const text = (key: string) => String(values[key] ?? "").trim() || null;
  const number = (key: string) => (typeof values[key] === "number" ? values[key] : null);
  return {
    name: String(values.name).trim(),
    level: values.level as Level,
    countryCode: text("countryCode")?.toUpperCase() ?? null,
    isoCode: text("isoCode"),
    latitude: number("latitude"),
    longitude: number("longitude"),
  } satisfies Body<"updateDivision">;
}

const form: FormBinding<Division> = {
  kind: "form",
  fields: {
    ...shared,
    parent: {
      ...parent,
      choices: {
        ...parent.choices!,
        search: {
          ...parent.choices!.search,
          chosen: (from: Division | undefined, reading) => (from ? optionOf(from, reading) : null),
        },
      },
    },
    level: {
      name: "level",
      errors: ["geo.level_not_deeper"],
      values: {
        continent: "CONTINENT",
        country: "COUNTRY",
        province: "PROVINCE",
        city: "CITY",
        town: "TOWN",
        neighbourhood: "NEIGHBOURHOOD",
      } satisfies Record<string, Level>,
    },
  },
  // `?parent=` is how "add a child" says where.
  from: (page) => (page.parent ? divisionAt(page.parent) : undefined),
  // Inside a place, the level a step below it is the likely one.
  initialFrom: (from) => {
    if (!from) return {};
    const below = isLevel(from.level) ? LEVELS[depthOf(from.level) + 1] : undefined;
    return below ? { parentId: from.id, level: below } : { parentId: from.id };
  },
  request: (values) => ({
    body: {
      ...changes(values),
      parentId: (values.parentId as string | null) || null,
    } satisfies Body<"createDivision">,
  }),
  after: ({ division }: Answer<"createDivision">, tools) => tools.go("detail", { id: division.id }),
};

const edit: FormBinding<Division> = {
  kind: "form",
  fields: {
    ...shared,
    level: {
      name: "level",
      errors: ["geo.level_not_deeper"],
      options: (reading) =>
        LEVELS.map((level) => ({ value: level, label: levelName(level, reading) })),
    },
  },
  edit: {
    source: thisDivision,
    operation: updateDivision,
    name: (division) => division.name,
    initial: ({ name, level, countryCode, isoCode, latitude, longitude }) => ({
      name,
      level,
      countryCode,
      isoCode,
      latitude,
      longitude,
    }),
    request: (values) => ({ body: changes(values) }),
  },
};

const move: FormDialogBinding<Place> = {
  kind: "form",
  fields: {
    parent: {
      ...parent,
      errors: [...parent.errors!, "geo.level_not_deeper"],
      choices: {
        ...parent.choices!,
        // Not itself, nothing inside it, and nothing at its level or below: the
        // server refuses each (geo.cycle, geo.level_not_deeper).
        choice: (place: Found, _page, about: Place, reading) =>
          place.id === about.id ||
          (place.ancestors ?? []).some(({ id }) => id === about.id) ||
          depthOf(place.level) >= depthOf(about.level)
            ? null
            : optionOf(place, reading),
      },
    },
  },
  request: ({ parentId }, _page, { id }) => ({
    params: { id },
    body: { parentId: parentId as string } satisfies Body<"moveDivision">,
  }),
};

const translation: FormDialogBinding<Division | PlaceNamed> = {
  kind: "form",
  fields: {
    loc: {
      name: "locale",
      options: () => locales.map((locale) => ({ value: locale, label: localeNames[locale] })),
    },
    name: { name: "name", rules: { maxLength: 200 } },
  },
  initial: (about) => ("locale" in about ? { locale: about.locale, name: about.name } : {}),
  says: ({ locale }, about, { words }) => {
    const now = "locale" in about ? undefined : about.translations?.[String(locale)];
    return now ? words("name-now", { name: now }) : null;
  },
  request: ({ locale, name }, _page, { id }) => ({
    params: { id, locale: locale as string },
    body: { name: name as string } satisfies Body<"setDivisionTranslation">,
  }),
};

export const binding: PageBinding = {
  recordName: (division: Division) => division.displayName ?? division.name,
  views: { tree: { kind: "custom", Component: DivisionsPage }, search, detail, form, edit },
  actions: {
    "add-inside": {
      when: ({ level }: Division) => level !== "NEIGHBOURHOOD",
      query: ({ id }: Division) => ({ parent: id }),
    },
    retire: { when: (place: Place) => !isRetired(place) },
    restore: {
      when: isRetired,
      request: ({ id }: Place) => ({
        params: { id },
        body: { isActive: true } satisfies Body<"updateDivision">,
      }),
    },
  },
  dialogs: {
    move,
    translation,
    reorder: { kind: "custom", Component: ReorderDialog },
    retire: {
      kind: "confirm",
      request: ({ id }: Place) => ({
        params: { id },
        body: { isActive: false } satisfies Body<"updateDivision">,
      }),
    },
    deleteRefused: { kind: "custom", Component: DeleteRefusedDialog },
    pack: { kind: "custom", Component: PackDialog },
    installPack: { kind: "custom", Component: InstallPackDialog },
    updatePack: { kind: "custom", Component: UpdatePackDialog },
    adoptPack: { kind: "custom", Component: AdoptPackDialog },
    uninstallPack: { kind: "custom", Component: UninstallPackDialog },
    export: { kind: "custom", Component: ExportPlacesDialog },
    delete: {
      kind: "confirm",
      refusals: {
        "geo.named_by_promotion": "deleteRefused",
        "geo.named_by_shipping_zone": "deleteRefused",
      },
      request: ({ id }: Place) => ({ params: { id } }),
      // From its own page there is no page left; from its parent's there is.
      after: (_answer, tools, { id }: Place, page) => {
        if (page.id === id) tools.go("tree");
      },
    },
  },
};
