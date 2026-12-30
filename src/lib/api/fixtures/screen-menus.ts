import {
  addMenuItem,
  createMenu,
  deleteMenu,
  deleteMenuItem,
  getMenu,
  listMenus,
  reorderMenuItems,
  updateMenu,
  updateMenuItem,
} from "../generated/quarkino-operations.ts";
import type { Answer, Row } from "../shapes.ts";
import { ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Menu = NonNullable<Answer<"getMenu">["menu"]>;
type Item = Menu["items"][number];
type Listed = Row<"listMenus", "menus">;

const item = (id: string, label: string, href: string | null, more: Partial<Item> = {}): Item => ({
  id,
  label,
  href,
  linkType: href ? "INTERNAL" : "NONE",
  hrefNavigable: href !== null,
  isActive: true,
  sortOrder: 0,
  children: [],
  ...more,
});

const menu = (id: string, slug: string, name: string, more: Partial<Menu> = {}): Menu => ({
  id,
  slug,
  name,
  location: "header",
  locale: null,
  layout: "STANDARD",
  isActive: true,
  items: [],
  createdAt: "2026-01-10T08:00:00.000Z",
  updatedAt: "2026-12-01T08:00:00.000Z",
  ...more,
});

/** Invented: nothing here is anybody's. */
const seed = (): Menu[] => [
  menu("menu_main", "main", "Main menu", {
    layout: "MEGA",
    locale: "fa",
    items: [
      item("mi_home", "Home", "/"),
      item("mi_shop", "Shop", "/shop", {
        sortOrder: 1,
        children: [
          item("mi_cats", "Categories", null, {
            children: [item("mi_pans", "Pans", "/shop/pans")],
          }),
          item("mi_sale", "Winter sale", "/sale", { sortOrder: 1, isActive: false }),
        ],
      }),
      item("mi_blog", "Blog", "/blog", { sortOrder: 2 }),
      item("mi_old", "Old page", "//old-page", { sortOrder: 3, hrefNavigable: false }),
    ],
  }),
  menu("menu_footer", "footer", "Footer", { location: "footer", isActive: false }),
];

/** As the list and the writes answer it: only one menu read by itself has its items. */
const bare = ({ items: _items, ...rest }: Menu): Listed => rest;

const rebuild = (items: Item[], change: (one: Item) => Item | null): Item[] =>
  items.flatMap((one) => {
    const next = change(one);
    return next ? [{ ...next, children: rebuild(next.children, change) }] : [];
  });
const flat = (items: Item[]): Item[] => items.flatMap((one) => [one, ...flat(one.children)]);

export function menuAnswers(): FixtureAnswer[] {
  let all = seed();
  let made = 0;
  const missing = () => refuse(404, "NOT_FOUND", "menus.not_found", "There is no such menu.");
  const find = (id: string | undefined) => all.find((one) => one.id === id);
  const keep = (next: Menu) => {
    all = all.map((one) => (one.id === next.id ? next : one));
    return next;
  };

  return [
    [
      listMenus,
      (request) =>
        paged(
          "menus",
          all
            .filter(
              ({ isActive }) =>
                !request.query.isActive || String(isActive) === request.query.isActive,
            )
            .map(bare),
          request,
        ),
    ],
    [
      getMenu,
      ({ params }) => {
        const found = find(params.id);
        return found ? ok({ menu: found }) : missing();
      },
    ],
    [
      createMenu,
      ({ body }) => {
        if (all.some((one) => one.slug === body.slug)) {
          return refuse(409, "CONFLICT", "menus.slug_taken", "Another menu has this slug.");
        }
        made += 1;
        const created = menu(`menu_new_${made}`, String(body.slug), String(body.name), {
          ...(body as Partial<Menu>),
        });
        all = [...all, created];
        return ok({ menu: bare(created) }, 201);
      },
    ],
    [
      updateMenu,
      ({ params, body }) => {
        const found = find(params.id);
        return found
          ? ok({ menu: bare(keep({ ...found, ...(body as Partial<Menu>) })) })
          : missing();
      },
    ],
    [
      deleteMenu,
      ({ params }) => {
        if (!find(params.id)) return missing();
        all = all.filter((one) => one.id !== params.id);
        return ok(null, 204);
      },
    ],
    [
      addMenuItem,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        made += 1;
        const { parentId: under, ...written } = body as Partial<Item> & { parentId?: string };
        const created = item(`mi_new_${made}`, String(body.label), written.href ?? null, written);
        keep({
          ...found,
          items: under
            ? rebuild(found.items, (one) =>
                one.id === under ? { ...one, children: [...one.children, created] } : one,
              )
            : [...found.items, created],
        });
        return ok({ item: created }, 201);
      },
    ],
    [
      updateMenuItem,
      ({ params, body }) => {
        const found = find(params.id);
        const target = found && flat(found.items).find((one) => one.id === params.itemId);
        if (!found || !target) return missing();
        if ("parentId" in body) {
          const parent = body.parentId as string | null;
          const without = rebuild(found.items, (one) => (one.id === target.id ? null : one));
          keep({
            ...found,
            items: parent
              ? rebuild(without, (one) =>
                  one.id === parent ? { ...one, children: [...one.children, target] } : one,
                )
              : [...without, target],
          });
          return ok({ item: target });
        }
        const changed = { ...target, ...(body as Partial<Item>) };
        keep({
          ...found,
          items: rebuild(found.items, (one) => (one.id === target.id ? changed : one)),
        });
        return ok({ item: changed });
      },
    ],
    [
      deleteMenuItem,
      ({ params }) => {
        const found = find(params.id);
        if (!found || !flat(found.items).some((one) => one.id === params.itemId)) return missing();
        keep({
          ...found,
          items: rebuild(found.items, (one) => (one.id === params.itemId ? null : one)),
        });
        return ok(null, 204);
      },
    ],
    [
      reorderMenuItems,
      ({ params, body }) => {
        const found = find(params.id);
        if (!found) return missing();
        const order = (body.orderedItemIds as string[]) ?? [];
        const sort = (list: Item[]): Item[] =>
          list
            .map((one, index) => ({
              ...one,
              sortOrder: order.includes(one.id) ? order.indexOf(one.id) : index,
            }))
            .sort((a, b) => a.sortOrder - b.sortOrder);
        const parent = body.parentId as string | null | undefined;
        keep({
          ...found,
          items: parent
            ? rebuild(found.items, (one) =>
                one.id === parent ? { ...one, children: sort(one.children) } : one,
              )
            : sort(found.items),
        });
        return ok({ menu: find(params.id) });
      },
    ],
  ];
}
