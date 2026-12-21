"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import * as React from "react";

import { CatalogShell, PreviewFrame, usePreview } from "@/catalog/CatalogShell";
import { catalogRender } from "@/catalog/render";
import { coversCombination, LIVE_ONLY_STATES } from "@/catalog/states";
import type { CatalogMeta, CatalogState } from "@/catalog/types";
import { CodeBlock } from "@/components/ui/code-block";
import { Separator } from "@/components/ui/separator";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";

/**
 * One entry, with its matrix rendered from its declaration.
 *
 * Nothing here is per-component. The page walks `variants` and `states` from
 * `meta.ts` and asks `render.tsx` for a cell — which is the difference the
 * skill draws between a catalogue and a page of hand-built demos: every entry
 * covers the same axes because none of them chooses which axes to cover.
 */
export function CatalogEntryView({ entry }: { entry: CatalogMeta }) {
  const t = useTranslations("catalog");
  const render = catalogRender[entry.name];
  // Read once for the page rather than per cell: it cannot differ between two
  // figures in the same grid, and the hint is the only thing that reads it.
  const coarse = useMediaQuery("(pointer: coarse)");

  // Every combination of every variant. One empty combination when a component
  // declares none, so the state matrix still renders.
  const combinations = React.useMemo(() => {
    return Object.entries(entry.variants).reduce<Record<string, string>[]>(
      (acc, [key, values]) =>
        acc.flatMap((base) => values.map((value) => ({ ...base, [key]: value }))),
      [{}],
    );
  }, [entry.variants]);

  return (
    <CatalogShell>
      <div className="space-y-8">
        <header className="space-y-3">
          <p className="text-theme-sm text-foreground-muted">{entry.summary}</p>
          <div className="border-warning/40 bg-warning-subtle rounded-panel border p-4">
            <p className="text-theme-xs text-foreground-subtle eyebrow font-semibold">
              {t("when-not")}
            </p>
            <p className="text-theme-sm text-foreground mt-1">{entry.whenNotToUse}</p>
          </div>
        </header>

        <Section title={t("import")}>
          <Code>{`import { ${entry.name} } from "${entry.importPath}";`}</Code>
        </Section>

        <Section title={t("example")}>
          <Code>{entry.example}</Code>
        </Section>

        {render ? (
          <>
            {combinations.map((combination, index) => (
              <Section
                key={index}
                variant={variantKey(combination)}
                title={
                  Object.keys(combination).length === 0
                    ? t("states")
                    : Object.entries(combination)
                        .map(([key, value]) => `${key}: ${value}`)
                        .join(" · ")
                }
              >
                <div
                  className={cn(
                    "grid grid-cols-1 gap-5",
                    !entry.fullWidth && "sm:grid-cols-2 xl:grid-cols-3",
                  )}
                >
                  {entry.states.map((state) => (
                    <PreviewFrame
                      key={state}
                      label={state}
                      hint={hintFor(entry, state, t, coarse, variantKey(combination))}
                    >
                      {render({ state, variant: combination, t })}
                    </PreviewFrame>
                  ))}
                </div>
              </Section>
            ))}
          </>
        ) : (
          <p className="text-theme-sm text-danger-strong">{t("no-renderer")}</p>
        )}

        <Section title={t("props")}>
          {entry.props.length === 0 ? (
            <p className="text-theme-sm text-foreground-subtle">{t("props-none")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="text-theme-sm w-full text-start">
                <thead>
                  <tr className="border-border-strong text-theme-xs text-foreground-subtle eyebrow border-b">
                    <th scope="col" className="py-2 pe-4 text-start font-semibold">
                      {t("prop")}
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start font-semibold">
                      {t("type")}
                    </th>
                    <th scope="col" className="py-2 pe-4 text-start font-semibold">
                      {t("default")}
                    </th>
                    <th scope="col" className="py-2 text-start font-semibold">
                      {t("description")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {entry.props.map((prop) => (
                    <tr
                      key={prop.name}
                      className="border-border border-b align-top last:border-b-0"
                    >
                      <td className="py-3 pe-4">
                        <span dir="ltr" className="text-theme-xs text-foreground font-mono">
                          {prop.name}
                          {prop.required && <span className="text-danger-strong">*</span>}
                        </span>
                      </td>
                      <td className="py-3 pe-4">
                        <span dir="ltr" className="text-theme-xs text-foreground-muted font-mono">
                          {prop.type}
                        </span>
                      </td>
                      <td className="py-3 pe-4">
                        <span dir="ltr" className="text-theme-xs text-foreground-subtle font-mono">
                          {prop.default ?? "—"}
                        </span>
                      </td>
                      <td className="text-foreground-muted py-3">{prop.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        <Separator />

        <footer className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <Meta title={t("governed-by")}>
            <ul className="space-y-1">
              {entry.skills.map((skill) => (
                <li key={skill}>
                  <Path>{`.claude/skills/${skill}`}</Path>
                </li>
              ))}
            </ul>
          </Meta>
          <Meta title={t("related")}>
            {entry.related.length === 0 ? (
              <p className="text-theme-xs text-foreground-subtle">—</p>
            ) : (
              <ul className="space-y-1">
                {entry.related.map((name) => (
                  <li key={name}>
                    <Link
                      href={`/catalog/${name}`}
                      className="text-theme-xs text-primary-strong hover:underline"
                    >
                      {name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Meta>
          <Meta title={t("source")}>
            <Path>{entry.sourcePath}</Path>
          </Meta>
        </footer>
      </div>
    </CatalogShell>
  );
}

/** States a live matrix cannot put a component into. See render.tsx. */
const LIVE_ONLY = new Set<string>(LIVE_ONLY_STATES);

/**
 * What the reader has to do to this cell before it shows them anything.
 *
 * Two kinds, and they are different admissions. *try it* means the catalogue
 * cannot put the component into this state at all — `hover` belongs to the
 * pointer. *open it* means the state is real and set correctly and is inside a
 * menu, panel, dialog or window that this cell deliberately leaves shut: an
 * open `Modal` hides the rest of the page from a screen reader, and an open
 * popper is `position: fixed` and lands on its neighbours, so a grid of them
 * would show less than a grid of triggers.
 *
 * The hint is what stops that being a lie by omission — four identical "Open"
 * buttons under four headings taught a reader nothing, and did not say why.
 * What is *behind* the button is not left to the reader's diligence either:
 * `e2e/catalogue.spec.ts` opens exactly these cells and measures what comes
 * out, from the same declaration this reads.
 */
function hintFor(
  entry: CatalogMeta,
  state: CatalogState,
  t: (key: string) => string,
  coarse: boolean,
  combination: string,
) {
  if (LIVE_ONLY.has(state)) return t("try-it");
  // Either axis earns the hint: a state that lives inside the surface,
  // or the one state whose surface is what the entry's variants differ by.
  // `Toast` is the second — its cell raises a toast in the declared tone, and
  // without this line the page shows a reader four identical buttons and says
  // nothing about what happens when they press one.
  const behind = entry.overlay?.states?.includes(state) || entry.overlay?.variantBorne === state;
  if (!entry.overlay || !behind) return undefined;
  // And not in a combination whose variant removes the surface: `TimePicker`
  // under `mode=input` is the platform's own field, so *open it* would point a
  // reader at a control that opens nothing here. The gate reads this same
  // declaration, which is what keeps the page and the gate describing one set.
  if (!coversCombination(entry.overlay, combination)) return undefined;
  // The gesture the reader's device has, not the one a mouse would use: Radix
  // opens this on a 700ms long-press too, so naming only the right-click told
  // a tablet the surface was unreachable when it was one press away.
  if (entry.overlay.open === "right-click")
    return t(coarse ? "press-and-hold-it" : "right-click-it");
  // Worth its own word rather than folding into *open it*, because the two ask
  // for different things: *open it* is a press that leaves the surface up, and
  // this one lasts only while the pointer stays. Phrased in the *open it*
  // family rather than borrowed from *try it* above, which is a different
  // admission entirely — that one says the catalogue cannot render the state
  // at all, and this one says it is behind a gesture the gate performs too.
  if (entry.overlay.open === "hover") return t("hover-it");
  // `CommandPalette` is the one surface whose states are about what was typed
  // into it rather than about the panel, and a reader who only opens it sees
  // the same palette three times.
  return entry.overlay.query ? t("open-it-and-search") : t("open-it");
}

/**
 * A combination, named the way the gate addresses it.
 *
 * `tone=danger,size=sm`, and the empty string for an entry that declares no
 * variants — which still gets the attribute, so a selector for the matrix
 * sections matches every entry rather than only the ones with axes.
 */
export const variantKey = (combination: Record<string, string>) =>
  Object.entries(combination)
    .map(([key, value]) => `${key}=${value}`)
    .join(",");

function Section({
  title,
  variant,
  children,
}: {
  title: string;
  variant?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3" data-catalog-variant={variant}>
      <h2 className="text-theme-xs text-foreground-subtle eyebrow font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Meta({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-theme-xs text-foreground-subtle eyebrow font-semibold">{title}</h3>
      {children}
    </div>
  );
}

/**
 * A file path, in a column narrower than the path.
 *
 * The one element on this page that could push the whole document sideways,
 * and it did: the footer is three columns from `sm` up, a path like
 * `src/components/fields/CheckboxField.tsx` has no space in it, and text with
 * no break opportunity does not wrap — it hangs off the end of its column and
 * takes the page with it. Measured at 1024, where the content column has just
 * given 290px to the sidebar and the three columns are at their narrowest:
 * **seventeen entries** overflowed, and the amount was a function of the path's
 * length rather than of anything the entry rendered.
 *
 * `break-words` is what the trail in `breadcrumb.tsx` uses and for the same
 * reason: the alternative is `truncate`, and a path with its tail cut off is
 * exactly the half a reader needs. Wrapping mid-token is ugly for three
 * characters and complete.
 */
function Path({ children }: { children: string }) {
  return (
    <span dir="ltr" className="text-theme-xs text-foreground-muted font-mono break-words">
      {children}
    </span>
  );
}

/**
 * Code is a Latin identifier wherever it appears, so it never mirrors.
 *
 * This used to be the block itself — a `<pre>`, a copy button and a height cap,
 * written here and rendered 116 times, in `src/catalog/` where no entry and
 * therefore no gate has ever looked at it. It is `CodeBlock` now, so the thing
 * drawing every sample in the catalogue is the thing the catalogue measures.
 */
function Code({ children }: { children: string }) {
  const { showCode } = usePreview();
  const t = useTranslations("catalog");

  return (
    <CodeBlock
      label={t("example")}
      code={children}
      copy={{ label: t("copy"), copiedLabel: t("copied") }}
      maxLines={showCode ? undefined : 6}
    />
  );
}
