"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { DisclosureMarker } from "@/components/ui/disclosure-parts";
import { cn } from "@/lib/cn";
import { useDirection } from "@radix-ui/react-direction";
import {
  findNode,
  flattenTree,
  moveIntoPreviousSibling,
  moveOutToGrandparent,
  moveWithinSiblings,
  statusRowId,
  type TreeMove,
  type TreeNode,
} from "@/lib/tree/model";

export interface TreeViewProps extends Omit<
  React.ComponentPropsWithoutRef<"div">,
  "onChange" | "onSelect"
> {
  nodes: readonly TreeNode[];
  /** Already translated. Names the tree for a reader. */
  label: string;
  /**
   * A node moved.
   *
   * The shape is the endpoint's: `PATCH .../terms/reorder` takes
   * `{ parentId, orderedTermIds }`, and moving a node to a new parent *is*
   * sending that parent's new ordered children. Reorder and reparent are one
   * call, so they are one callback. Omit it and the tree is read-only —
   * the affordances are absent rather than present and inert.
   */
  onMove?: (nodeId: string, move: TreeMove) => void;
  selectedId?: string;
  onSelect?: (id: string) => void;
  /**
   * A node was opened: where the children of a `lazy` one are asked for. Called
   * again for one that `failed`, when the operator asks for another try.
   */
  onExpand?: (id: string) => void;
  /** Open at first render. After that the tree remembers what was opened. */
  defaultExpanded?: readonly string[];
  /**
   * A picture of what the node is, before its name. Hidden from a reader, so
   * whatever it shows has to be said in words too, in the label or the meta.
   */
  renderIcon?: (node: TreeNode) => React.ReactNode;
  /**
   * A few muted words at the row's end: what kind of node, a code, how many
   * are inside. Read as the node's description, so its name stays its label.
   * Nothing, and the row has none.
   */
  renderMeta?: (node: TreeNode) => React.ReactNode;
}

/**
 * A nested structure, walkable and rearrangeable from the keyboard.
 *
 * The ARIA `tree` pattern: one tab stop for the whole tree, arrows to move
 * within it, and the *tree* — not each node — owns focus management. A tree of
 * two hundred tab stops is a tree nobody tabs past.
 *
 * **Reorder is not drag-only.** `a11y-rtl` and `super-admin-experience` both
 * land on this and it is the requirement most often skipped, because dragging
 * demos well: Alt with an arrow moves the focused node, and the result is
 * announced. A move nobody can hear is a move a keyboard user cannot verify.
 *
 * **A branch that is read late says how that goes.** An open `lazy` node has a
 * row under it while it loads, when it failed and when it turned out empty. The
 * row is an item of the tree like any other, so the arrows reach it and Enter
 * tries a failed one again; the node itself is `aria-busy` while it waits.
 *
 * Indentation and the expand glyph mirror, because a tree is structure rather
 * than content — the depth of a node reads from the inline start in both
 * directions. What does *not* mirror is which physical key means "in": in a
 * right-to-left tree ArrowLeft goes *into* the parent, because "in" is toward
 * the inline start and the inline start is on the right. The key names are DOM
 * identifiers; the meaning is the thing that flips.
 */
export function TreeView({
  nodes,
  label,
  onMove,
  selectedId,
  onSelect,
  onExpand,
  defaultExpanded = [],
  renderIcon,
  renderMeta,
  className,
  ...props
}: TreeViewProps) {
  const t = useTranslations("tree");
  // The provider the locale feeds, rather than the locale's table: a primitive
  // reads the direction it is drawn in, and imports no configuration.
  const rtl = useDirection() === "rtl";

  const [expanded, setExpanded] = React.useState<Set<string>>(() => new Set(defaultExpanded));
  const [focusId, setFocusId] = React.useState<string | null>(null);
  const [announcement, setAnnouncement] = React.useState("");
  const [openedId, setOpenedId] = React.useState<string | null>(null);

  const rows = React.useMemo(() => flattenTree(nodes, expanded), [nodes, expanded]);
  const has = (id: string) => rows.some((row) => row.node.id === id);
  // A status row goes away when the children arrive. Its node keeps the place.
  const above = rows.find((row) => statusRowId(row.node.id) === focusId)?.node.id;
  const activeId = focusId && has(focusId) ? focusId : (above ?? rows[0]?.node.id);
  const activeIndex = rows.findIndex((row) => row.node.id === activeId);
  const active = rows[activeIndex];

  const toggle = (id: string, open?: boolean) => {
    if (open ?? !expanded.has(id)) {
      onExpand?.(id);
      setOpenedId(id);
    }
    setAnnouncement("");
    setExpanded((current) => {
      const next = new Set(current);
      const shouldOpen = open ?? !next.has(id);
      if (shouldOpen) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  /** Another try at a branch that failed. It is open already. */
  const retry = (id: string) => {
    setAnnouncement("");
    setOpenedId(id);
    onExpand?.(id);
  };

  /** How the branch that was opened last is doing, for who cannot see its rows. */
  const progress = (): string => {
    const opened = rows.find((row) => row.node.id === openedId);
    if (!opened?.expanded || !opened.node.lazy) return "";
    const { label: name, children, failed } = opened.node;
    if (opened.status === "loading") return t("loading-in", { name });
    if (opened.status === "failed") return t("failed-in", { name, reason: failed ?? "" });
    if (opened.status === "empty") return t("empty-in", { name });
    return t("opened", { name, count: children?.length ?? 0 });
  };

  /**
   * Announce what the move produced, not that a key was pressed.
   *
   * "Moved to position 2 of 4 under Catalogue" is verifiable; "moved down" is
   * not, and after two of them a keyboard user has lost track of where they
   * are.
   */
  const announceMove = (nodeId: string, move: TreeMove) => {
    // Read off the move itself rather than off a re-flattened tree. The first
    // version flattened the result with only the new parent expanded, so a
    // parent nested inside a *collapsed* ancestor was not in the flat list at
    // all — and an indent under a second-level node announced "position 1 of
    // 1" with no parent named. The move already carries both facts.
    const position = move.orderedIds.indexOf(nodeId) + 1;
    const total = move.orderedIds.length;
    const parent = move.parentId ? findNode(nodes, move.parentId) : null;

    setAnnouncement(
      parent
        ? t("moved-under", { position, total, parent: parent.label })
        : t("moved-root", { position, total }),
    );
  };

  const attemptMove = (nodeId: string, move: TreeMove | null) => {
    if (!move || !onMove) {
      // Nothing changed, and saying so beats silence — a keyboard user
      // otherwise cannot tell a refused move from an unhandled key.
      setAnnouncement(t("cannot-move"));
      return;
    }
    onMove(nodeId, move);
    // Opening clears what was said before, so the move is announced after it.
    if (move.parentId) toggle(move.parentId, true);
    announceMove(nodeId, move);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!active) return;
    const id = active.node.id;

    // "In" is toward the inline start, and the inline start swaps. The key
    // names are DOM identifiers and never mirror; the meaning does.
    const inward = rtl ? "ArrowLeft" : "ArrowRight";
    const outward = rtl ? "ArrowRight" : "ArrowLeft";

    if (event.altKey) {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        attemptMove(id, moveWithinSiblings(nodes, id, -1));
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        attemptMove(id, moveWithinSiblings(nodes, id, 1));
      } else if (event.key === inward) {
        event.preventDefault();
        attemptMove(id, moveIntoPreviousSibling(nodes, id));
      } else if (event.key === outward) {
        event.preventDefault();
        attemptMove(id, moveOutToGrandparent(nodes, id));
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setFocusId(rows[Math.min(rows.length - 1, activeIndex + 1)]?.node.id ?? id);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setFocusId(rows[Math.max(0, activeIndex - 1)]?.node.id ?? id);
    } else if (event.key === inward) {
      event.preventDefault();
      // Open a closed node; on an open one, step into its first child. That is
      // the ARIA pattern, and it is why one key does two things.
      if (active.hasChildren && !active.expanded) toggle(id, true);
      else if (active.expanded) setFocusId(rows[activeIndex + 1]?.node.id ?? id);
    } else if (event.key === outward) {
      event.preventDefault();
      if (active.expanded) toggle(id, false);
      else if (active.parentId) setFocusId(active.parentId);
    } else if (event.key === "Home") {
      event.preventDefault();
      setFocusId(rows[0]?.node.id ?? id);
    } else if (event.key === "End") {
      event.preventDefault();
      setFocusId(rows[rows.length - 1]?.node.id ?? id);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (active.about) {
        if (active.status === "failed") retry(active.about.id);
        return;
      }
      if (active.hasChildren) toggle(id);
      onSelect?.(id);
    }
  };

  return (
    <div {...props} className={cn("flex flex-col", className)}>
      <div
        role="tree"
        aria-label={label}
        // One tab stop for the tree, which is the whole point of the pattern:
        // a tree of two hundred tab stops is a tree nobody tabs past.
        tabIndex={0}
        aria-activedescendant={activeId ? `tree-${activeId}` : undefined}
        onKeyDown={onKeyDown}
        className="focus-visible:outline-ring rounded-control focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {rows.map((row) => {
          const meta = row.about ? undefined : renderMeta?.(row.node);
          const icon = row.about ? undefined : renderIcon?.(row.node);
          const described = meta !== undefined && meta !== null && meta !== false;
          return (
            <div
              key={row.node.id}
              id={`tree-${row.node.id}`}
              role="treeitem"
              // The meta is inside the row and would be read into its name: the
              // name is said apart, and the meta after it as the description.
              aria-label={
                described
                  ? [row.node.label, row.node.locked && t("locked")].filter(Boolean).join(" ")
                  : undefined
              }
              aria-describedby={described ? `tree-${row.node.id}-meta` : undefined}
              aria-level={row.depth + 1}
              aria-posinset={row.index + 1}
              aria-setsize={row.siblingCount}
              aria-expanded={row.hasChildren ? row.expanded : undefined}
              aria-busy={(!row.about && row.status === "loading") || undefined}
              aria-selected={selectedId === row.node.id}
              onClick={() => {
                setFocusId(row.node.id);
                if (!row.about) onSelect?.(row.node.id);
                else if (row.status === "failed") retry(row.about.id);
              }}
              className={cn(
                "text-theme-sm rounded-item flex min-h-11 cursor-default items-center gap-1 py-1 pe-2",
                row.node.id === activeId && "bg-surface-raised",
                selectedId === row.node.id && "bg-primary-subtle text-primary-strong font-medium",
              )}
              // Depth reads from the inline start in both directions, which is
              // what makes a logical property the only correct one here.
              style={{ paddingInlineStart: `${row.depth * 1.25 + 0.5}rem` }}
            >
              {row.hasChildren ? (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  data-state={row.expanded ? "open" : "closed"}
                  onClick={(event) => {
                    event.stopPropagation();
                    toggle(row.node.id);
                  }}
                  className="text-foreground-subtle flex h-6 w-6 shrink-0 items-center justify-center"
                >
                  {/* `data-state` rather than a class picked from `row.expanded`:
                    the row keeps the state for its keyboard model, and the
                    marker stops being a second reader of it. */}
                  <DisclosureMarker axis="inline" className="size-3" />
                </button>
              ) : (
                <span aria-hidden="true" className="h-6 w-6 shrink-0" />
              )}
              {row.about ? (
                <span className="text-foreground-muted">
                  {row.status === "failed" ? (
                    <>
                      <span dir="auto" className="text-danger-strong">
                        {row.about.failed}
                      </span>{" "}
                      <span className="text-foreground underline">{t("retry")}</span>
                    </>
                  ) : (
                    t(row.status === "loading" ? "loading" : "empty")
                  )}
                </span>
              ) : (
                <>
                  {icon && (
                    <span aria-hidden="true" className="text-foreground-subtle me-1 flex shrink-0">
                      {icon}
                    </span>
                  )}
                  <span dir="auto" className="truncate">
                    {row.node.label}
                  </span>
                </>
              )}
              {row.node.locked && (
                <span className="text-theme-xs text-foreground-subtle ms-2">{t("locked")}</span>
              )}
              {described && (
                <span
                  id={`tree-${row.node.id}-meta`}
                  className="text-theme-xs text-foreground-muted ms-auto truncate ps-3"
                >
                  {meta}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {onMove && <p className="text-theme-xs text-foreground-subtle mt-2">{t("reorder-hint")}</p>}

      {/* Politely: the operator initiated the move and is not waiting to be
          interrupted, but they do need to hear where the node landed. */}
      <span aria-live="polite" className="sr-only">
        {announcement || progress()}
      </span>
    </div>
  );
}
