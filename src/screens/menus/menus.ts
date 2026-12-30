import type { Answer } from "@/lib/api/shapes";
import type { TreeNode } from "@/lib/tree/model";

export type Menu = NonNullable<Answer<"getMenu">["menu"]>;
export type MenuItem = Menu["items"][number];

export function findItem(items: readonly MenuItem[], id: string | undefined): MenuItem | undefined {
  for (const item of items) {
    if (item.id === id) return item;
    const inside = findItem(item.children, id);
    if (inside) return inside;
  }
  return undefined;
}

/** The item an item sits under, or `null` at the top. */
export function parentOf(items: readonly MenuItem[], id: string): string | null | undefined {
  for (const item of items) {
    if (item.id === id) return null;
    if (item.children.some((child) => child.id === id)) return item.id;
    const inside = parentOf(item.children, id);
    if (inside !== undefined) return inside;
  }
  return undefined;
}

/** Its address is one the site no longer turns into a link. */
export const isBroken = ({ hrefNavigable, linkType }: MenuItem) =>
  hrefNavigable === false && linkType !== "NONE";

/** How many items are below this one, at every depth. */
export const below = (item: MenuItem): number =>
  item.children.reduce((sum, child) => sum + 1 + below(child), 0);

export const count = (items: readonly MenuItem[]): number =>
  items.reduce((sum, item) => sum + 1 + below(item), 0);

export function nodesOf(items: readonly MenuItem[], mark: (item: MenuItem) => string): TreeNode[] {
  return [...items]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => ({
      id: item.id,
      label: mark(item) ? `${item.label} ${mark(item)}` : item.label,
      children: nodesOf(item.children, mark),
    }));
}

/** An item opened as a dialog's record is told from the menu by what only an item has. */
export const isItem = (record: unknown): record is MenuItem =>
  typeof record === "object" && record !== null && "linkType" in record;
