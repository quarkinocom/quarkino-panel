"use client";
import { useTranslations } from "next-intl";
import React from "react";

import { Breadcrumb } from "@/components/ui/breadcrumb";

interface BreadcrumbProps {
  pageTitle: string;
  /**
   * Draw the trail beside the title. Off for the home page, where a trail
   * of "Home › Dashboard" leads from the page to itself.
   */
  trail?: boolean;
}

/**
 * A page's heading and the trail beside it.
 *
 * The trail used to be hand-drawn here — its own `<ol>`, its own chevron SVG,
 * and `text-gray-500` / `dark:text-white/90` throughout, which is TailAdmin's
 * palette rather than this repo's token layer and therefore a header that did
 * not re-brand. It now renders through `Breadcrumb`, which is the panel's one
 * implementation of a trail; this component is what is left, which is a page
 * header and never was a breadcrumb.
 *
 * `pageTitle` arrives already translated, and is the attribute that made
 * `check-hardcoded-strings.mjs` grow its `PROP` rule — see the comment there.
 *
 * **The title is the page's `<h1>`**. It was an `<h2>`, so nine routes
 * had no `<h1>` at all — the one heading a screen reader lists first and jumps
 * to with `1`. The rule, in `component-standards`: the component that draws a
 * screen's title owns its `<h1>` — this one on a plain page, `ListShell` and
 * `DetailShell` on theirs — and nothing inside the page draws another.
 */
const PageBreadcrumb: React.FC<BreadcrumbProps> = ({ pageTitle, trail = true }) => {
  const t = useTranslations("common.pagebreadcrumb");

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-foreground text-xl font-semibold">{pageTitle}</h1>
      {trail && (
        <Breadcrumb
          items={[
            { key: "home", label: t("home"), href: "/" },
            { key: "page", label: pageTitle },
          ]}
        />
      )}
    </div>
  );
};

export default PageBreadcrumb;
