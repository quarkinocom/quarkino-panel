"use client";

import * as React from "react";

import { fallbackBrand, type Brand } from "@/config/brand";

const BrandingContext = React.createContext<Brand>(fallbackBrand);

/**
 * Carries the resolved brand across the client boundary.
 *
 * The resolution itself happens on the server (`lib/branding/load.ts`), so
 * this is a delivery mechanism, not a fetch. The default is the fallback,
 * which means a component rendered outside the provider — a test, a story —
 * still gets a working brand rather than throwing.
 */
export function BrandingProvider({ brand, children }: { brand: Brand; children: React.ReactNode }) {
  return <BrandingContext.Provider value={brand}>{children}</BrandingContext.Provider>;
}

/** The active brand. Never import `fallbackBrand` in a component instead. */
export function useBranding(): Brand {
  return React.useContext(BrandingContext);
}
