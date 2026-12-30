"use client";
import * as React from "react";

import { PERSON_PAGES } from "@/config/person-pages";

import { useMenuKeys } from "./NavigationProvider";

/** Leads to somebody's page, or nowhere for an operator whose menu has none. */
export type PersonHref = (id: string) => string | null;

export function usePersonHref(): PersonHref {
  const keys = useMenuKeys();
  return React.useCallback(
    (id) => {
      // Without a menu to ask, as in a panel that has mounted none, the first is it.
      const page = keys ? PERSON_PAGES.find(({ nav }) => keys.has(nav)) : PERSON_PAGES[0];
      return page ? page.path.replace("{id}", encodeURIComponent(id)) : null;
    },
    [keys],
  );
}
