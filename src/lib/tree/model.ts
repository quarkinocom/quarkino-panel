/**
 * A tree, and the four things a person can do to one.
 *
 * Pure, and separated from the component for a reason particular to this
 * shape: **every move is easy to get almost right.** Dropping a node onto its
 * own descendant, moving the last child of a collapsed parent, moving out of a
 * root — each produces a tree that still renders and is quietly wrong, which
 * no screenshot catches.
 *
 * The move callback's shape is the endpoint's, not an invention:
 *
 *     PATCH /admin/taxonomies/{id}/terms/reorder
 *       { parentId: string | null, orderedTermIds: string[] }
 *
 * Reorder and reparent are **one call** — moving a node to a new parent is
 * sending that parent's new ordered children — so they are one callback here.
 * The same body appears on menus, blocks, content-type fields and spec-form
 * groups: five endpoints, one shape.
 */
import type { ReactNode } from "react";

export interface TreeNode {
  id: string;
  /** Already translated, or the record's own name. The base names nothing. */
  label: string;
  /** Drawn before the label, and hidden from a screen reader: the label says it. */
  icon?: ReactNode;
  /**
   * A muted line about the node, already translated: its kind, a code, how much
   * is inside. Read after the name, never as part of it.
   */
  description?: string;
  children?: TreeNode[];
  /**
   * Its children are read when it is opened, and `onExpand` says when. Until
   * they are here `children` is left out, and an empty list is a node that was
   * read and holds nothing.
   */
  lazy?: true;
  /** Why the children of a `lazy` one could not be read, already translated. */
  failed?: string;
  /** A node the caller will not let anything move into or out of. */
  locked?: boolean;
}

/** What a move produces, in the shape the endpoints take. */
export interface TreeMove {
  parentId: string | null;
  orderedIds: string[];
}

/** What an open `lazy` node has under it while it has no children to show. */
export type BranchStatus = "loading" | "failed" | "empty";

/** The id of the row that says so. No record's id ends like this. */
export const statusRowId = (id: string) => `${id}::status`;

/** Every node, flattened with its depth — what a tree renders and windows. */
export interface FlatNode {
  node: TreeNode;
  depth: number;
  parentId: string | null;
  /** Index among its siblings. */
  index: number;
  siblingCount: number;
  hasChildren: boolean;
  expanded: boolean;
  /** On an open `lazy` node with nothing under it: why there is nothing. */
  status?: BranchStatus;
  /** On the row below that one: the node it speaks for. */
  about?: TreeNode;
}

function statusOf(node: TreeNode): BranchStatus | undefined {
  if (!node.lazy || node.children?.length) return undefined;
  if (node.children) return "empty";
  return node.failed === undefined ? "loading" : "failed";
}

/**
 * The visible rows, in order.
 *
 * Collapsed subtrees are not rendered *and not walked* — a deep tree with one
 * expanded branch should cost the branch, not the tree.
 */
export function flattenTree(
  nodes: readonly TreeNode[],
  expanded: ReadonlySet<string>,
  depth = 0,
  parentId: string | null = null,
): FlatNode[] {
  const rows: FlatNode[] = [];
  nodes.forEach((node, index) => {
    const hasChildren = !!node.children?.length || node.lazy === true;
    const isExpanded = hasChildren && expanded.has(node.id);
    const status = isExpanded ? statusOf(node) : undefined;
    rows.push({
      node,
      depth,
      parentId,
      index,
      siblingCount: nodes.length,
      hasChildren,
      expanded: isExpanded,
      ...(status && { status }),
    });
    if (status) {
      rows.push({
        node: { id: statusRowId(node.id), label: "" },
        depth: depth + 1,
        parentId: node.id,
        index: 0,
        siblingCount: 1,
        hasChildren: false,
        expanded: false,
        status,
        about: node,
      });
    }
    if (isExpanded && node.children) {
      rows.push(...flattenTree(node.children, expanded, depth + 1, node.id));
    }
  });
  return rows;
}

/**
 * The node with this id, the list it lives in, and where.
 *
 * It returns the node itself rather than leaving every caller to read
 * `siblings[index]` back out. That read is sound, since the index came from
 * `findIndex` on the same list, but it was written eight times, and each copy
 * was one edit away from an index into the wrong list.
 */
function locate(
  nodes: TreeNode[],
  id: string,
  parentId: string | null = null,
): { node: TreeNode; siblings: TreeNode[]; index: number; parentId: string | null } | null {
  const index = nodes.findIndex((node) => node.id === id);
  const node = nodes[index];
  if (node) return { node, siblings: nodes, index, parentId };
  for (const node of nodes) {
    if (!node.children) continue;
    const found = locate(node.children, id, node.id);
    if (found) return found;
  }
  return null;
}

/** Every id at or under this node. */
export function subtreeIds(node: TreeNode): string[] {
  return [node.id, ...(node.children ?? []).flatMap(subtreeIds)];
}

/**
 * May this node move into that parent?
 *
 * The check that matters is the one a drag-and-drop library forgets: **a node
 * cannot move into its own descendant.** Allowing it detaches the subtree from
 * the tree entirely — the nodes still exist, still have parents, and are
 * unreachable from the root.
 */
export function canMoveInto(
  nodes: readonly TreeNode[],
  id: string,
  parentId: string | null,
): boolean {
  const found = locate(nodes as TreeNode[], id);
  if (!found) return false;
  const { node } = found;
  if (node.locked) return false;
  if (parentId === null) return true;
  if (subtreeIds(node).includes(parentId)) return false;
  const target = locate(nodes as TreeNode[], parentId);
  return !!target && !target.node.locked;
}

/** Children of a parent, or the roots when it is null. */
export function childrenOf(nodes: readonly TreeNode[], parentId: string | null): TreeNode[] {
  if (parentId === null) return [...nodes];
  const found = locate(nodes as TreeNode[], parentId);
  return found ? [...(found.node.children ?? [])] : [];
}

/**
 * Move a node one place among its siblings.
 *
 * Returns `null` where the move cannot happen — first child moving up, last
 * moving down — so the caller can say nothing changed rather than announcing a
 * move that did not occur.
 */
export function moveWithinSiblings(
  nodes: readonly TreeNode[],
  id: string,
  direction: -1 | 1,
): TreeMove | null {
  const found = locate(nodes as TreeNode[], id);
  if (!found || found.node.locked) return null;
  const neighbour = found.siblings[found.index + direction];
  if (!neighbour) return null;

  const orderedIds = found.siblings.map((node) =>
    node === found.node ? neighbour.id : node === neighbour ? found.node.id : node.id,
  );
  return { parentId: found.parentId, orderedIds };
}

/**
 * Make a node a child of its preceding sibling.
 *
 * "Indent" in a tree means exactly this, and it is only possible when there is
 * a sibling above to become the parent — a first child has nowhere to go in.
 */
export function moveIntoPreviousSibling(nodes: readonly TreeNode[], id: string): TreeMove | null {
  const found = locate(nodes as TreeNode[], id);
  if (!found) return null;
  const { node } = found;
  // A first child has no sibling above it, and `newParent` is then undefined.
  const newParent = found.siblings[found.index - 1];
  if (!newParent || node.locked || newParent.locked) return null;

  const siblings = newParent.children ?? [];
  return { parentId: newParent.id, orderedIds: [...siblings.map((child) => child.id), id] };
}

/**
 * Move a node out to sit after its own parent.
 *
 * "Outdent". A root node has no parent to come out of, which is a move that
 * cannot happen rather than one that silently does nothing.
 */
export function moveOutToGrandparent(nodes: readonly TreeNode[], id: string): TreeMove | null {
  const found = locate(nodes as TreeNode[], id);
  if (!found || found.parentId === null) return null;
  const { node } = found;
  if (node.locked) return null;

  const parent = locate(nodes as TreeNode[], found.parentId);
  if (!parent) return null;
  const grandparentId = parent.parentId;
  const targets = parent.siblings.map((sibling) => sibling.id);
  targets.splice(parent.index + 1, 0, id);
  return { parentId: grandparentId, orderedIds: targets };
}

/** A node anywhere in the tree, expanded or not. */
export function findNode(nodes: readonly TreeNode[], id: string): TreeNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = node.children ? findNode(node.children, id) : null;
    if (found) return found;
  }
  return null;
}

/** The tree with a move applied, for an optimistic render before the request lands. */
export function applyMove(nodes: readonly TreeNode[], id: string, move: TreeMove): TreeNode[] {
  const found = locate(nodes as TreeNode[], id);
  if (!found) return [...nodes];
  const moving = found.node;

  // Detach first, so a move within one list does not see itself twice.
  const detach = (list: readonly TreeNode[]): TreeNode[] =>
    list
      .filter((node) => node.id !== id)
      .map((node) => (node.children ? { ...node, children: detach(node.children) } : node));

  const without = detach(nodes);

  const order = (list: readonly TreeNode[]): TreeNode[] => {
    const byId = new Map(list.map((node) => [node.id, node]));
    byId.set(id, moving);
    return move.orderedIds
      .map((childId) => byId.get(childId))
      .filter((node): node is TreeNode => !!node);
  };

  if (move.parentId === null) return order(without);

  const insert = (list: readonly TreeNode[]): TreeNode[] =>
    list.map((node) => {
      if (node.id === move.parentId) {
        return { ...node, children: order(node.children ?? []) };
      }
      return node.children ? { ...node, children: insert(node.children) } : node;
    });

  return insert(without);
}
