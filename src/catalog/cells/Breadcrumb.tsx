import { Home } from "lucide-react";

import { Breadcrumb } from "@/components/ui/breadcrumb";
import type { BreadcrumbCrumb } from "@/components/ui/breadcrumb";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * A four-level trail, which is the depth `maxItems` is set for and therefore
 * the one that shows both sides of the rule: `default` sits exactly on the cap
 * and `overflow` goes past it.
 *
 * The words are the catalogue's own neutral ones. A breadcrumb's sample data is
 * where product vocabulary gets in — every gallery demo of one says *Orders* or
 * *Products* — and this component is going into two panels that share no nouns.
 */
function BreadcrumbCell({ state, variant, t }: RenderArgs) {
  const root: BreadcrumbCrumb = {
    key: "root",
    label: t("breadcrumb-root"),
    href: "/",
    icon: <Home className="size-4" />,
    // The root as a glyph, which is what all five sources did and the one thing
    // they were right about: it is the crumb whose word carries least.
    iconOnly: true,
  };

  const section: BreadcrumbCrumb = {
    key: "section",
    label: t("breadcrumb-section"),
    href: "/",
  };

  const group: BreadcrumbCrumb = {
    key: "group",
    label: t("breadcrumb-group"),
    href: "/",
    // A level with alternatives beside it. The link still works — the menu is
    // a second control, not a replacement for the first.
    siblings: [
      { key: "a", label: t("breadcrumb-sibling-a"), href: "/" },
      { key: "b", label: t("breadcrumb-sibling-b"), href: "/" },
    ],
  };

  const page: BreadcrumbCrumb = {
    key: "page",
    label: is(state, "long") ? t("breadcrumb-long") : t("breadcrumb-page"),
  };

  // Empty is the **root**: one crumb, nothing above it. Not an absent trail —
  // the operator still has to be told where they are, and a component that
  // rendered nothing here would make a working page look like it lost its
  // chrome.
  const items = is(state, "empty")
    ? [{ key: "root", label: t("breadcrumb-root") }]
    : is(state, "overflow")
      ? // Six levels against a cap of four, so two go behind the menu. They
        // carry *different* words on purpose: a collapsed menu listing the same
        // label twice demonstrates the control without demonstrating what it is
        // for, which is what the first version of this cell did.
        [
          root,
          { key: "l1", label: t("breadcrumb-level-a"), href: "/" },
          { key: "l2", label: t("breadcrumb-level-b"), href: "/" },
          { key: "l3", label: t("breadcrumb-level-c"), href: "/" },
          group,
          page,
        ]
      : [root, section, group, page];

  return (
    <Breadcrumb
      items={items}
      loading={is(state, "loading")}
      variant={(variant.variant ?? "plain") as "plain"}
      separator={(variant.separator ?? "chevron") as "chevron"}
    />
  );
}

export const breadcrumbCell: CatalogRenderer = (args) => <BreadcrumbCell {...args} />;
