/**
 * The tax classes and the zone the server ships, with the names it ships them
 * under. A screen that names them in its own words keeps a `class-name.<key>`
 * and `zone-name.<key>` for each, and names one through `shippedName`.
 */
export const SHIPPED_CLASSES: Readonly<Record<string, string>> = {
  standard: "Standard rate",
  zero: "Zero-rated",
  exempt: "Exempt",
};

export const SHIPPED_ZONES: Readonly<Record<string, string>> = { world: "All destinations" };
