// Every violation the three scanners exist to catch, in one file.
// tests/gates/scanners.test.ts asserts that each of them is reported.
import * as React from "react";

const navItems = [{ name: "Dashboard", path: "/" }];

export default function Offences() {
  return (
    <div className="rounded-l-control fixed left-0 z-99999 ml-4 text-right">
      <h2 className="pr-2">Analytics overview</h2>
      <button title="Save changes">{"Publish"}</button>
      <p>{navItems.length ? "Drop Files Here" : "Nothing to drop"}</p>
      <span>{navItems[0].name}</span>
      <p>Press Enter To Continue</p>
      {/* A Tailwind stock scale: not a hex, not an arbitrary value, and not
          the brand palette — so it passes every other rule and still never
          re-themes. */}
      <span className="bg-emerald-500 text-amber-300" />
    </div>
  );
}

// A component reaching past the adapter for a backend's own shape — the import
// this base cannot allow, because a fork that uses another backend cannot take
// the component with it.
import type { Quarkino } from "@/lib/api";
export type Leaked = Quarkino.paths["/admin/me"]["get"];

// Naming one backend's adapter directly is the same mistake in a second form.
import { quarkinoAdapter } from "@/lib/api/adapters/quarkino";
// The operations table too: a component that names one is one product's.
import { getCurrentAdmin } from "@/lib/api/generated/quarkino-operations";
export const namedOperation = getCurrentAdmin;
// And the shapes of what it answers.
import type { Answer } from "@/lib/api/shapes";
export type LeakedAnswer = Answer<"getCurrentAdmin">;
export const leaked = quarkinoAdapter.name;

// Namespaces nothing reads. The `messages.json` beside this fixture declares
// `server-side`, `built-at-runtime` and `handed-along` as well as `catalog`;
// this file names only the last, so the other three must be reported.
import { useTranslations as intlNamespace } from "next-intl";

export function onlyOneNamespace() {
  const t = intlNamespace("catalog");
  return t("summary");
}

// A second binding of the same name in the same file — the ordinary shape of a
// component with a card inside it, and 29 of this repo's 43 namespaces wore it.
// The escape rule read this `const t =` as the first binding leaking somewhere
// unfollowable, declared `catalog` unknowable, and stopped reporting
// `catalog.close` above. So this fixture proves the *finding survives*: both
// bindings are declarations, neither is an escape.
export function alsoReadsCatalogue() {
  const t = intlNamespace("catalog");
  return t("summary");
}

// The brand scale, named directly. Every one of these keeps the base's indigo
// on a fork that re-branded, and stays perfectly readable while doing it.
export const brandLeak = (
  <a className="bg-brand-500 hover:bg-brand-600 text-brand-500 focus:border-brand-300 focus:ring-brand-500/10">
    {" "}
  </a>
);

// A prop default, which no rule above can see: it is not JSX text, not a
// quoted attribute, not an object property. Three of these had shipped.
// The second is the one-word case — legal in general, because a lone
// capitalised token is usually an enum value, and an offence here because the
// parameter's own name says it carries words.
export function Defaults({
  title = "YouTube video",
  hint = "Optional",
  className = "text-theme-sm",
}: {
  title?: string;
  hint?: string;
  className?: string;
}) {
  return <p className={className}>{`${title}${hint}`}</p>;
}

// The same default one line deeper, in the shape most of this repo's
// primitives are written in: the destructuring is followed by `, ref` rather
// than by `)`, and a rule that only accepted `)` would never have seen it.
export const Named = React.forwardRef<HTMLInputElement, { label?: string }>(function Named(
  { label = "Search results" },
  ref,
) {
  return <input ref={ref} aria-label={label} />;
});
