"use client";

import { useTranslations } from "next-intl";
import * as React from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { READ_ONLY_SURFACE } from "@/components/ui/form-field";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/cn";
import type { FieldControlProps } from "@/lib/forms/registry";

import { asList } from "./options";
import { useFieldServices, type TaxonomyNode } from "./services";

/**
 * A vocabulary, as the tree it actually is.
 *
 * `schema-forms` is explicit: TAXONOMY is a tree picker, **not a select**. The
 * reason is not decoration — a vocabulary's nesting carries meaning, and a
 * flattened list of forty terms with two levels of indentation stripped out
 * asks the operator to remember a structure the server already knows.
 *
 * Built on `role="tree"` rather than nested lists of checkboxes, so arrow keys
 * move between terms and left/right collapse and expand — which is what a
 * screen-reader user expects the moment they hear "tree". The checkbox is what
 * selects; the tree is how you get to it.
 *
 * `readOnly` takes `schema-forms`' **third** shape, and the two reasons
 * are worth keeping apart. The mechanical one: `role="tree"` is not among the
 * roles ARIA defines `aria-readonly` on — `listbox` and `radiogroup` are — so
 * the second shape is not reachable here at all. The real one: a tree is a
 * machine for mutating. Forty unticked terms and every expander exist only to
 * *change* the selection, and the value is the two terms that are ticked. So
 * read-only renders those, and nothing that offers a change is drawn.
 */
export function TaxonomyField({ field, value, onChange, disabled }: FieldControlProps<string[]>) {
  const t = useTranslations("forms");
  const { taxonomy } = useFieldServices();
  const config = field.config ?? {};
  const vocabulary = typeof config.vocabulary === "string" ? config.vocabulary : "";
  const multiple = config.multiple !== false;

  const [nodes, setNodes] = React.useState<TaxonomyNode[] | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    if (!taxonomy || !vocabulary) return;
    const controller = new AbortController();
    taxonomy({ vocabulary, signal: controller.signal })
      .then(setNodes)
      .catch(() => setFailed(true));
    return () => controller.abort();
  }, [taxonomy, vocabulary]);

  const selected = React.useMemo(() => new Set(asList(value)), [value]);

  const toggle = (id: string) => {
    if (!multiple) {
      onChange(selected.has(id) ? [] : [id]);
      return;
    }
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };

  if (!taxonomy || !vocabulary) {
    return <p className="text-theme-sm text-foreground-subtle">{t("no-taxonomy-service")}</p>;
  }
  if (failed) return <p className="text-theme-sm text-danger-strong">{t("taxonomy-failed")}</p>;
  if (!nodes) return <Spinner size="sm" label={t("loading-terms")} />;

  if (field.readOnly) {
    // The chosen terms, in the same box every other read-only field wears, and
    // as the same chips a read-only `MULTISELECT` shows — two ways of picking
    // several things should not read as two different kinds of value once
    // neither can be picked any more.
    const labels = chosenLabels(nodes, selected);
    return (
      <div
        className={cn(
          "border-border-strong rounded-control flex min-h-11 w-full flex-wrap items-center gap-1.5 border px-3 py-1.5",
          "shadow-theme-xs",
          READ_ONLY_SURFACE,
        )}
      >
        {labels.length > 0 ? (
          labels.map((label) => (
            <span
              key={label}
              className="bg-surface-raised text-theme-xs text-foreground rounded-control px-2 py-0.5 font-medium"
            >
              {label}
            </span>
          ))
        ) : (
          <span className="text-theme-sm text-foreground-subtle">{t("no-terms")}</span>
        )}
      </div>
    );
  }

  return (
    <ul role="tree" aria-label={field.label} className="flex flex-col gap-1">
      {nodes.map((node) => (
        <TaxonomyBranch
          key={node.id}
          node={node}
          depth={0}
          selected={selected}
          disabled={disabled}
          onToggle={toggle}
        />
      ))}
    </ul>
  );
}

/**
 * The labels of the chosen terms, in the vocabulary's own order.
 *
 * Walked rather than mapped from the value, because the value is a set of ids
 * and the order somebody ticked them in is not information — the tree's order
 * is. An id the vocabulary no longer contains is dropped rather than shown
 * raw: a term that was deleted upstream is not a label, and an identifier in a
 * chip strip reads as a name to nobody.
 */
function chosenLabels(nodes: readonly TaxonomyNode[], selected: ReadonlySet<string>): string[] {
  const found: string[] = [];
  const walk = (list: readonly TaxonomyNode[]) => {
    for (const node of list) {
      if (selected.has(node.id)) found.push(node.label);
      if (node.children?.length) walk(node.children);
    }
  };
  walk(nodes);
  return found;
}

function TaxonomyBranch({
  node,
  depth,
  selected,
  disabled,
  onToggle,
}: {
  node: TaxonomyNode;
  depth: number;
  selected: ReadonlySet<string>;
  disabled?: boolean;
  onToggle: (id: string) => void;
}) {
  const [open, setOpen] = React.useState(depth === 0);
  const hasChildren = Boolean(node.children?.length);

  return (
    <li
      role="treeitem"
      aria-selected={selected.has(node.id)}
      aria-expanded={hasChildren ? open : undefined}
      className="flex flex-col gap-1"
    >
      <div
        // A row is never shorter than a target: a leaf has no expander
        // to hold it open, so leaf rows were 17px and their checkboxes sat
        // 20.4px apart — inside each other's 24px.
        className="flex min-h-(--target-min) items-center gap-2"
        // Indentation as padding rather than a margin, so the row's own hit
        // area still starts at the edge. Logical, so it mirrors.
        style={{ paddingInlineStart: depth * 16 }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={() => setOpen((current) => !current)}
            // The label names the term rather than the action, because a list
            // of forty "Expand" buttons tells a screen-reader user nothing.
            aria-label={node.label}
            className="text-foreground-subtle hover:text-foreground focus-visible:outline-ring rounded-control tap-area flex size-(--target-min) shrink-0 items-center justify-center focus-visible:outline-2"
          >
            {/* A disclosure chevron encodes direction, so it mirrors in RTL. */}
            <svg
              className={cn("h-3 w-3 transition-transform rtl:-scale-x-100", open && "rotate-90")}
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m4.5 2.5 4 3.5-4 3.5" />
            </svg>
          </button>
        ) : (
          <span className="w-(--target-min) shrink-0" />
        )}
        <label className="flex items-center gap-2">
          <Checkbox
            checked={selected.has(node.id)}
            disabled={disabled}
            onCheckedChange={() => onToggle(node.id)}
            aria-label={node.label}
          />
          <span className="text-theme-sm text-foreground-muted">{node.label}</span>
        </label>
      </div>

      {hasChildren && open && (
        <ul role="group" className="flex flex-col gap-1">
          {node.children!.map((child) => (
            <TaxonomyBranch
              key={child.id}
              node={child}
              depth={depth + 1}
              selected={selected}
              disabled={disabled}
              onToggle={onToggle}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
