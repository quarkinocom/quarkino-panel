"use client";
import Link from "next/link";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading-level";
import { useToast } from "@/components/ui/toast";
import { TreeView } from "@/components/ui/tree-view";
import {
  deleteTaxonomyTerm,
  reorderTaxonomyTerms,
  setTaxonomyTermTranslation,
  updateTaxonomyTerm,
} from "@/lib/api/generated/quarkino-operations";
import type { Body } from "@/lib/api/shapes";
import { Chips } from "@/lib/pages/cells";
import { usePage } from "@/lib/pages/PageProvider";
import type { TreeMove } from "@/lib/tree/model";

import { Translations } from "../translation/Translations";
import { below, findTerm, nodesOf, parentOf, placed, type Taxonomy } from "./taxonomies";

/**
 * The taxonomy's terms as a tree that can be walked and rearranged from the keyboard.
 * A move is saved as it is made: under another term first, then in its place there.
 */
export function TermTree({ record: taxonomy }: { record: Taxonomy }) {
  const { offered, reading, tools, perform, viewHref } = usePage();
  const { words } = reading;
  const toast = useToast();
  const [selectedId, setSelectedId] = React.useState<string>();

  const nodes = React.useMemo(
    () => nodesOf(taxonomy.terms, (term) => (term.isActive ? "" : words("inactive-mark"))),
    [taxonomy.terms, words],
  );
  const selected = findTerm(taxonomy.terms, selectedId);
  const path = placed(taxonomy.terms).find(({ id }) => id === selectedId)?.path;
  const arranging = offered(reorderTaxonomyTerms);

  const move = async (id: string, to: TreeMove) => {
    try {
      if (parentOf(taxonomy.terms, id) !== to.parentId) {
        await perform(updateTaxonomyTerm, {
          params: { id: taxonomy.id, termId: id },
          body: { parentId: to.parentId } satisfies Body<"updateTaxonomyTerm">,
        });
      }
      await perform(reorderTaxonomyTerms, {
        params: { id: taxonomy.id },
        body: {
          parentId: to.parentId,
          orderedTermIds: to.orderedIds,
        } satisfies Body<"reorderTaxonomyTerms">,
      });
    } catch (error) {
      toast({
        variant: "error",
        title: words("move-failed"),
        description: error instanceof Error ? error.message : undefined,
      });
      // What the server holds is what the tree shows.
      tools.refresh();
    }
  };

  if (taxonomy.terms.length === 0) {
    return <p className="text-theme-sm text-foreground-muted">{words("no-terms")}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <TreeView
        nodes={nodes}
        label={words("tree-label", { name: taxonomy.name })}
        selectedId={selectedId}
        onSelect={setSelectedId}
        onMove={arranging ? (id, to) => void move(id, to) : undefined}
        defaultExpanded={taxonomy.terms.map((term) => term.id)}
      />
      {selected ? (
        <div className="border-border flex flex-col gap-3 border-t pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-foreground font-medium">
              <bdi>{selected.name}</bdi>
            </span>
            <Chips
              chips={[
                selected.isActive
                  ? { label: words("active"), tone: "success" }
                  : { label: words("inactive"), tone: "neutral" },
              ]}
            />
          </div>
          <p className="text-theme-sm text-foreground-muted">
            {words("term-summary", { slug: selected.slug, count: below(selected) })}
            {path && path !== selected.name && (
              <bdi className="block">
                {words("parent-path", { path: path.slice(0, path.lastIndexOf(" › ")) })}
              </bdi>
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            {offered(updateTaxonomyTerm) && (
              <Button asChild size="sm" variant="outline">
                <Link
                  href={viewHref("termEdit", { id: taxonomy.id, termId: selected.id })}
                  aria-label={words("edit-term", { name: selected.name })}
                >
                  {words("edit")}
                </Link>
              </Button>
            )}
            {offered(deleteTaxonomyTerm) && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={words("delete-term", { name: selected.name })}
                onClick={() => tools.open("deleteTerm", selected, selected.name)}
              >
                {words("delete")}
              </Button>
            )}
          </div>
          <Heading className="text-theme-sm text-foreground mt-2 font-medium">
            {words("translations")}
          </Heading>
          <Translations
            key={selected.id}
            entity="term"
            record={selected}
            edit={setTaxonomyTermTranslation}
            dialog="translate"
          />
        </div>
      ) : (
        <p className="text-theme-sm text-foreground-muted">{words("pick-term")}</p>
      )}
    </div>
  );
}
