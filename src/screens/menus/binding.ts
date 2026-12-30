import { getMenu, listMenus, updateMenu } from "@/lib/api/generated/quarkino-operations";
import type { Answer, Body, Row } from "@/lib/api/shapes";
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
} from "@/lib/pages/binding";

import { DeleteMenuDialog } from "./DeleteMenuDialog";
import { DeleteMenuItemDialog } from "./DeleteMenuItemDialog";
import { MenuTree } from "./MenuTree";
import { fromPairs, toPairs } from "@/lib/forms/key-value";
import { count, isItem, type Menu, type MenuItem } from "./menus";

type Listed = Row<"listMenus", "menus">;
type Layout = NonNullable<Listed["layout"]>;
type Changes = Body<"updateMenu">;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const pairs = (value: unknown) => (Array.isArray(value) ? toPairs(value) : []);
const SLUG = { pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$", maxLength: 120 };
const optional = (value: unknown) => text(value) || null;

/** Picked, not left empty: a picker needs a value for it, and the server is sent `null`. */
const NO_LANGUAGE = "NONE";
const SAME_TAB = "SAME";
const language = (value: unknown) => (text(value) === NO_LANGUAGE ? null : text(value) || null);
const target = (value: unknown) => (text(value) === SAME_TAB ? null : text(value) || null);

const LAYOUTS = { standard: "STANDARD", mega: "MEGA", "multi-column": "MULTI_COLUMN" } as const;
const LINKS = {
  "a-page-of-this-site": "INTERNAL",
  "another-site": "EXTERNAL",
  heading: "NONE",
} as const;
type Link = (typeof LINKS)[keyof typeof LINKS];

const layoutName = (layout: Layout | undefined, { words }: Reading) =>
  words(layout === "MEGA" ? "mega" : layout === "MULTI_COLUMN" ? "multi-column" : "standard");

const standing = (active: boolean | undefined, { words }: Reading): Chip =>
  active === false
    ? { label: words("inactive"), tone: "neutral" }
    : { label: words("active"), tone: "success" };

/** The languages a menu may be labelled with. A label only; the server keeps any text. */
const languages = ({ words }: Reading) => [
  { value: NO_LANGUAGE, label: words("no-language") },
  { value: "fa", label: words("persian") },
  { value: "en", label: words("english") },
];

const targets = ({ words }: Reading) => [
  { value: SAME_TAB, label: words("same-tab") },
  { value: "_blank", label: words("new-tab") },
];

const listing: ListBinding<Listed> = {
  kind: "list",
  operation: listMenus,
  rowId: (menu) => menu.id,
  rowName: (menu) => menu.name,
  rowParams: ({ id }) => ({ id }),
  counts: [{ words: "count-total" }],
  columns: {
    name: { value: (menu) => menu.name },
    slug: { value: (menu) => menu.slug },
    loc: { value: (menu) => menu.location },
    layout: {
      value: (menu, reading): Chip => ({
        label: layoutName(menu.layout, reading),
        tone: "neutral",
      }),
    },
    locale: { value: (menu) => menu.locale },
    updated: { value: (menu) => menu.updatedAt },
  },
  // The board's tabs. The server keeps no saved views of menus.
  savedViews: {
    resource: "menus",
    presets: {
      operation: listMenus,
      items: [
        { id: "active", label: "tab-active", filters: () => ({ isActive: "true" }) },
        { id: "off", label: "tab-off", filters: () => ({ isActive: "false" }) },
      ],
    },
  },
  // The server's range over when a menu was made, as the board's one filter.
  filters: { created: { key: "created", range: true } },
};

const detail: RecordBinding<Menu> = {
  kind: "record",
  source: { operation: getMenu, pick: (answer: Answer<"getMenu">) => answer.menu },
  title: (menu) => menu.name,
  subtitle: (menu, reading) =>
    reading.words("detail-sub", {
      slug: menu.slug,
      where: menu.location ?? reading.words("no-location"),
      layout: layoutName(menu.layout, reading),
    }),
  chips: (menu, reading) => [
    standing(menu.isActive, reading),
    { label: reading.words("items-count", { count: count(menu.items) }), tone: "neutral" },
  ],
  blocks: {
    "items.menu-tree": { kind: "custom", Component: MenuTree, framed: true },
  },
};

const settings: FieldBindings = {
  name: { name: "name", rules: { maxLength: 160 } },
  location: {
    name: "location",
    rules: { maxLength: 60 },
    control: "MENU_PLACE",
    choices: {
      operation: listMenus,
      // Each place once, however many menus are in it.
      pick: ({ menus }: Answer<"listMenus">) =>
        [...new Set(menus.flatMap(({ location }) => location ?? []))].sort(),
      choice: (place: string) => ({ value: place, label: place }),
    },
  },
  locale: { name: "locale", options: languages },
  isActive: { name: "isActive" },
};

const create: FormBinding<Menu> = {
  kind: "form",
  fields: {
    ...settings,
    slug: { name: "slug", rules: SLUG },
    layout: { name: "layout", values: LAYOUTS },
  },
  initial: { layout: "STANDARD", locale: NO_LANGUAGE, isActive: true },
  request: (values) => ({
    body: {
      name: text(values.name),
      slug: text(values.slug),
      location: optional(values.location),
      locale: language(values.locale),
      layout: (text(values.layout) || "STANDARD") as Layout,
      isActive: values.isActive !== false,
    } satisfies Body<"createMenu">,
  }),
  after: (created: Answer<"createMenu">, tools) =>
    created.menu?.id ? tools.go("detail", { id: created.menu.id }) : tools.go("list"),
};

const edit: FormBinding<Menu> = {
  kind: "form",
  fields: {
    ...settings,
    slug: { name: "slug" },
    layout: { name: "layout", values: LAYOUTS },
  },
  request: () => {
    throw new Error("The edit page never creates.");
  },
  edit: {
    source: { operation: getMenu, pick: (answer: Answer<"getMenu">) => answer.menu },
    operation: updateMenu,
    name: (menu) => menu.name,
    initial: (menu) => ({
      name: menu.name,
      slug: menu.slug,
      location: menu.location,
      locale: menu.locale ?? NO_LANGUAGE,
      layout: menu.layout,
      isActive: menu.isActive,
    }),
    request: (values, params, menu) => ({
      params: { id: params.id ?? menu.id },
      body: {
        name: text(values.name),
        location: optional(values.location),
        locale: language(values.locale),
        layout: (text(values.layout) || menu.layout) as Layout,
        isActive: values.isActive !== false,
      } satisfies Changes,
    }),
    title: "edit-title",
    submit: "edit-submit",
    toast: "edit-toast",
  },
};

const itemFields: FieldBindings = {
  label: { name: "label", rules: { maxLength: 160 } },
  linkType: { name: "linkType", values: LINKS },
  // A heading has no address.
  href: {
    name: "href",
    rules: { maxLength: 2048 },
    autocomplete: "off",
    required: false,
    errors: ["menu.link_requires_href", "menu.a_none_heading_item_must_not"],
  },
  iconFile: {
    name: "iconAssetId",
    control: "SETTING_IMAGE",
    errors: ["menu.iconassetid_does_not_reference_a_known"],
  },
  rel: { name: "rel", rules: { maxLength: 120 } },
  target: { name: "target", options: targets },
  isActive: { name: "isActive" },
};

/** A heading links nowhere, so whatever is in the address box is not sent. */
const addressOf = (values: Record<string, unknown>) =>
  text(values.linkType) === "NONE" ? null : optional(values.href);

const iconName = {
  name: "iconSlug",
  rules: { maxLength: 120 },
  errors: ["menu.provide_either_iconslug_or_iconassetid_not"],
};

/** The page's own menu means the top level; an item means under it. */
const addItem: FormDialogBinding<Menu | MenuItem> = {
  kind: "form",
  fields: {
    ...itemFields,
    icon: iconName,
    config: { name: "config" },
  },
  initial: () => ({ linkType: "INTERNAL", target: SAME_TAB, isActive: true }),
  request: (values, params, under) => ({
    params: { id: params.id ?? "" },
    body: {
      label: text(values.label),
      linkType: (text(values.linkType) || "INTERNAL") as Link,
      href: addressOf(values),
      target: target(values.target),
      rel: optional(values.rel),
      ...(text(values.iconSlug) ? { iconSlug: text(values.iconSlug) } : {}),
      ...(text(values.iconAssetId) ? { iconAssetId: text(values.iconAssetId) } : {}),
      ...(pairs(values.config).length > 0 ? { config: fromPairs(pairs(values.config)) } : {}),
      isActive: values.isActive !== false,
      ...(isItem(under) ? { parentId: under.id } : {}),
    } satisfies Body<"addMenuItem">,
  }),
};

const itemValues = (item: MenuItem): FormValues => ({
  label: item.label,
  linkType: item.linkType,
  href: item.href ?? "",
  target: item.target ?? SAME_TAB,
  rel: item.rel ?? "",
  iconSlug: item.iconSlug ?? "",
  iconAssetId: item.iconAssetId ?? "",
  isActive: item.isActive,
});

const itemBody = (values: FormValues) =>
  ({
    label: text(values.label),
    linkType: (text(values.linkType) || "INTERNAL") as Link,
    href: addressOf(values),
    target: target(values.target),
    rel: optional(values.rel),
    iconSlug: optional(values.iconSlug),
    iconAssetId: optional(values.iconAssetId),
    isActive: values.isActive !== false,
  }) satisfies Body<"updateMenuItem">;

/**
 * Only what was changed: an address is judged again whenever it is sent, and an
 * old one the server no longer takes would refuse a new label with it.
 */
function itemChanges(values: FormValues, item: MenuItem): Body<"updateMenuItem"> {
  const before: Record<string, unknown> = itemBody(itemValues(item));
  const now = itemBody(values);
  const changed = Object.entries(now).filter(([name, value]) => value !== before[name]);
  return changed.length > 0
    ? (Object.fromEntries(changed) as Body<"updateMenuItem">)
    : { label: now.label };
}

const editItem: FormDialogBinding<MenuItem> = {
  kind: "form",
  fields: { ...itemFields, iconSlug: iconName },
  initial: itemValues,
  request: (values, params, item) => ({
    params: { id: params.id ?? "", itemId: item.id },
    body: itemChanges(values, item),
  }),
};

/** An item whose stored address is refused now: its label is still its own to change. */
const fixItem: FormDialogBinding<MenuItem> = {
  kind: "form",
  fields: { label: itemFields.label!, href: itemFields.href! },
  initial: itemValues,
  request: (values, params, item) => ({
    params: { id: params.id ?? "", itemId: item.id },
    body: itemChanges({ ...itemValues(item), ...values }, item),
  }),
};

export const binding: PageBinding = {
  recordName: (menu: Menu) => menu.name,
  views: { list: listing, detail, form: create, edit },
  actions: {
    "copy-slug": { copies: ({ slug }: Menu) => slug },
    "switch-off": { when: (menu: Listed) => menu.isActive },
    "switch-the-menu-off": { when: (menu: Menu) => menu.isActive },
  },
  dialogs: {
    item: addItem as FormDialogBinding<unknown>,
    editItem: editItem as FormDialogBinding<unknown>,
    fixItem: fixItem as FormDialogBinding<unknown>,
    deleteItem: { kind: "custom", Component: DeleteMenuItemDialog },
    off: {
      kind: "confirm",
      request: ({ id }: { id: string }) => ({
        params: { id },
        body: { isActive: false } satisfies Changes,
      }),
    },
    delete: { kind: "custom", Component: DeleteMenuDialog },
  },
};
