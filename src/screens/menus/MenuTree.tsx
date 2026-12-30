"use client";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { TreeView } from "@/components/ui/tree-view";
import {
  addMenuItem,
  deleteMenuItem,
  reorderMenuItems,
  updateMenuItem,
} from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import type { TreeMove } from "@/lib/tree/model";

import { below, findItem, isBroken, nodesOf, parentOf, type Menu } from "./menus";

/**
 * The menu's items as a tree that can be walked and rearranged from the keyboard.
 * A move is saved as it is made: under another item first, then in its place there.
 */
export function MenuTree({ record: menu }: { record: Menu }) {
  const { offered, perform, reading, tools } = usePage();
  const { words } = reading;
  const toast = useToast();
  const [selectedId, setSelectedId] = React.useState<string>();

  const nodes = React.useMemo(
    () =>
      nodesOf(menu.items, (item) =>
        [isBroken(item) && words("no-link-mark"), !item.isActive && words("inactive-mark")]
          .filter(Boolean)
          .join(" "),
      ),
    [menu.items, words],
  );
  const selected = findItem(menu.items, selectedId);

  const fail = (error: unknown, title: string) => {
    toast({
      variant: "error",
      title,
      description: error instanceof Error ? error.message : undefined,
    });
    tools.refresh();
  };

  const move = async (id: string, to: TreeMove) => {
    let moved = false;
    try {
      if (parentOf(menu.items, id) !== to.parentId) {
        await perform(updateMenuItem, {
          params: { id: menu.id, itemId: id },
          body: { parentId: to.parentId } satisfies Body<"updateMenuItem">,
        });
        moved = true;
      }
      await perform(reorderMenuItems, {
        params: { id: menu.id },
        body: {
          parentId: to.parentId,
          orderedItemIds: to.orderedIds,
        } satisfies Body<"reorderMenuItems">,
      });
    } catch (error) {
      if (!moved) return fail(error, words("move-failed"));
      toast({
        variant: "warning",
        title: words("moved-last"),
        description: words("moved-last-body"),
      });
      tools.refresh();
    }
  };

  const switchTo = async (id: string, isActive: boolean) => {
    try {
      await perform(updateMenuItem, {
        params: { id: menu.id, itemId: id },
        body: { isActive } satisfies Body<"updateMenuItem">,
      });
      toast({ variant: "success", title: words(isActive ? "shown" : "hidden") });
    } catch (error) {
      fail(error, words("move-failed"));
    }
  };

  if (menu.items.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-items")}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <TreeView
        nodes={nodes}
        label={words("tree-label", { name: menu.name })}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onMove={offered(reorderMenuItems) ? (id, to) => void move(id, to) : undefined}
        defaultExpanded={menu.items.map((item) => item.id)}
      />
      {selected ? (
        <div className="border-border flex flex-col gap-3 border-t pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-foreground font-medium">
              <bdi>{selected.label}</bdi>
            </span>
            <Chips
              chips={[
                selected.isActive
                  ? { label: words("active"), tone: "success" }
                  : { label: words("inactive"), tone: "neutral" },
                ...(isBroken(selected)
                  ? [{ label: words("no-link"), tone: "danger" as const }]
                  : []),
              ]}
            />
          </div>
          <p className="text-theme-sm text-foreground-muted">
            {words("item-summary", {
              target: selected.href ?? words("heading-item"),
              count: below(selected),
            })}
          </p>
          {isBroken(selected) && (
            <p className="text-theme-sm text-foreground">{words("no-link-body")}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {offered(updateMenuItem) && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={words("edit-item", { name: selected.label })}
                  onClick={() =>
                    tools.open(
                      isBroken(selected) ? "fixItem" : "editItem",
                      selected,
                      selected.label,
                    )
                  }
                >
                  {words("edit")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label={words(selected.isActive ? "hide-item" : "show-item", {
                    name: selected.label,
                  })}
                  onClick={() => void switchTo(selected.id, !selected.isActive)}
                >
                  {words(selected.isActive ? "hide" : "show")}
                </Button>
              </>
            )}
            {offered(addMenuItem) && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={words("add-below-item", { name: selected.label })}
                onClick={() => tools.open("item", selected, selected.label)}
              >
                {words("add-below")}
              </Button>
            )}
            {offered(deleteMenuItem) && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={words("delete-item", { name: selected.label })}
                onClick={() => tools.open("deleteItem", selected, selected.label)}
              >
                {words("delete")}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <p className="text-theme-sm text-foreground-muted">{words("pick-item")}</p>
      )}
    </div>
  );
}
