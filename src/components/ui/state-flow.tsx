"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import * as React from "react";

import { StatusChip, type StatusTone } from "@/components/ui/status-chip";
import { cn } from "@/lib/cn";

export interface StateFlowNode {
  /** Stable, and what an edge names. Never shown. */
  id: string;
  /** Already translated. */
  label: string;
  tone?: StatusTone;
}

export interface StateFlowEdge {
  from: string;
  to: string;
  /** What causes the move, already translated. An unlabelled move is only an arrow. */
  label?: string;
}

export interface StateFlowProps extends Omit<React.ComponentPropsWithoutRef<"ol">, "children"> {
  nodes: readonly StateFlowNode[];
  edges: readonly StateFlowEdge[];
  /** The state the record is in now, if the diagram is about one. */
  current?: string;
  /** Names the diagram, since a list of states is not one until it is. Already translated. */
  label: string;
}

/**
 * The states a record can be in, and the moves between them.
 *
 * **It is drawn as a list of states with their moves written under each, not as
 * boxes joined by lines.** A state machine in a panel is a thing an operator
 * reads — *from Paid, Ship takes it to Shipped* — and a drawing of it has to be
 * laid out by coordinates, mirrored by hand under `fa`, and described again
 * for anyone who cannot see it. A list is all three already: it is flow
 * layout, so it follows the document direction without a mirrored `x`, and
 * every move is a sentence a screen reader reads as one — the state, the
 * cause, and where it leads. The arrow glyph is the only part that has a
 * direction, and it flips.
 *
 * Every state carries its tone as a word-bearing `StatusChip`, so tone is never
 * colour alone. An edge that names a state not in `nodes` is a caller bug and
 * throws outside production, for the reason `StatusSteps` does: drawing a
 * move to nowhere is the failure that gets shipped.
 *
 * ```tsx
 * <StateFlow
 *   label={t("order-states")}
 *   nodes={[{ id: "paid", label: t("paid"), tone: "info" }, …]}
 *   edges={[{ from: "paid", to: "shipped", label: t("ship") }]}
 * />
 * ```
 */
export const StateFlow = React.forwardRef<HTMLOListElement, StateFlowProps>(function StateFlow(
  { nodes, edges, current, label, className, ...props },
  ref,
) {
  const t = useTranslations("state-flow");
  const byId = new Map(nodes.map((node) => [node.id, node]));

  if (process.env.NODE_ENV !== "production") {
    for (const edge of edges) {
      if (!byId.has(edge.from) || !byId.has(edge.to)) {
        throw new Error(
          `<StateFlow> edge ${edge.from} -> ${edge.to} names a state that is not in nodes`,
        );
      }
    }
    if (current !== undefined && !byId.has(current)) {
      throw new Error(`<StateFlow current="${current}"> does not match any node id`);
    }
  }

  return (
    <ol
      ref={ref}
      aria-label={label}
      {...props}
      className={cn("grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3", className)}
    >
      {nodes.map((node) => {
        const moves = edges.filter((edge) => edge.from === node.id);
        const isCurrent = node.id === current;
        return (
          <li
            key={node.id}
            aria-current={isCurrent ? "true" : undefined}
            className={cn(
              "rounded-surface bg-surface flex min-w-0 flex-col gap-2 border p-3",
              isCurrent ? "border-primary" : "border-border",
            )}
          >
            <p className="flex min-w-0 flex-wrap items-center gap-2">
              <StatusChip tone={node.tone ?? "neutral"} size="md">
                {node.label}
              </StatusChip>
              {isCurrent && (
                <span className="text-theme-xs text-foreground-muted">{t("current")}</span>
              )}
            </p>
            {moves.length === 0 ? (
              <p className="text-theme-xs text-foreground-subtle">{t("terminal")}</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {moves.map((edge, index) => (
                  <li
                    key={`${edge.to}-${index}`}
                    className="text-theme-sm text-foreground flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5"
                  >
                    {edge.label && (
                      <>
                        <span dir="auto" className="text-foreground-muted min-w-0 break-words">
                          {edge.label}
                        </span>{" "}
                      </>
                    )}
                    {/* The arrow points the way the text runs, so it flips; the
                        words say what the glyph says. */}
                    <ArrowRight
                      aria-hidden="true"
                      className="text-foreground-subtle size-4 shrink-0 rtl:rotate-180"
                    />
                    {/* Spaces between the spans, because a reader that joins the
                        text of a list item would otherwise run them together. */}{" "}
                    <span className="sr-only">{t("leads-to")}</span>{" "}
                    <span className="min-w-0 font-medium break-words">
                      {byId.get(edge.to)?.label}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
});
