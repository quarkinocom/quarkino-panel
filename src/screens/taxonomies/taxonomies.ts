import type { Answer } from "@/lib/api/shapes";
import type { TreeNode } from "@/lib/tree/model";

export type Taxonomy = NonNullable<Answer<"getTaxonomy">["taxonomy"]>;
export type Term = Taxonomy["terms"][number];

/** A term, found anywhere in the tree. */
export function findTerm(terms: readonly Term[], id: string | undefined): Term | undefined {
  for (const term of terms) {
    if (term.id === id) return term;
    const inside = findTerm(term.children, id);
    if (inside) return inside;
  }
  return undefined;
}

/** The term a term sits under, or `null` for one at the top. */
export function parentOf(terms: readonly Term[], id: string): string | null | undefined {
  for (const term of terms) {
    if (term.id === id) return null;
    if (term.children.some((child) => child.id === id)) return term.id;
    const inside = parentOf(term.children, id);
    if (inside !== undefined) return inside;
  }
  return undefined;
}

/** A term as one line of a list: where it stands, and everything it stands under. */
export interface Placed {
  id: string;
  path: string;
  /** Its own id and those above it. */
  within: readonly string[];
}
export const placed = (terms: readonly Term[], above?: Placed): Placed[] =>
  [...terms]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .flatMap((term) => {
      const own: Placed = {
        id: term.id,
        path: above ? `${above.path} › ${term.name}` : term.name,
        within: [...(above?.within ?? []), term.id],
      };
      return [own, ...placed(term.children, own)];
    });

/** How many terms are below this one, at every depth. */
export const below = (term: Term): number =>
  term.children.reduce((sum, child) => sum + 1 + below(child), 0);

/** The tree the keyboard-walkable view draws. `mark` tells a hidden term from a live one. */
export function nodesOf(terms: readonly Term[], mark: (term: Term) => string): TreeNode[] {
  return [...terms]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((term) => ({
      id: term.id,
      label: mark(term) ? `${term.name} ${mark(term)}` : term.name,
      children: nodesOf(term.children, mark),
    }));
}
