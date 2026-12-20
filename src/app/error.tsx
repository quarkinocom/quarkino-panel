"use client";

import type * as React from "react";

import { MainContent } from "@/components/common/MainContent";
import { RouteError } from "@/components/common/RouteError";

/**
 * Anything under the root layout that no closer boundary caught.
 *
 * `/signin`, `/signup` and `not-found.tsx` have no shell to preserve, so this
 * is where their failures land — with the providers, the tokens, the fonts and
 * the direction all still in place, because the root layout is *above* this
 * boundary rather than inside it. Only a root layout that throws goes past it,
 * and that is `global-error.tsx`.
 *
 * It replaces every layout below the root, the `<main>` they draw included, so
 * it brings its own. The admin shell's boundary does not: it renders
 * inside the shell's `<main>`, and a second one there would be the duplicate
 * the skip link cannot choose between.
 */
export default function RootError(props: React.ComponentProps<typeof RouteError>) {
  return (
    <MainContent>
      <RouteError {...props} />
    </MainContent>
  );
}
