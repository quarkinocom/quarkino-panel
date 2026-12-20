/**
 * Dotted paths, which are how a nested field is addressed.
 *
 * The format is not a choice made here — it is the one the adapter already
 * flattens `AppError.fields` into (`address.city`, `items.0.sku`), so a server
 * rejection and a client rule land on the same input without a second mapping
 * between them. `data-layer` records why: `schema-forms` recurses into `GROUP`,
 * and a nested error has to find its control.
 */

/** `["address"], "city"` → `address.city`. A repeat index is a segment: `items.0.sku`. */
export function joinPath(parents: readonly (string | number)[], key: string | number): string {
  return [...parents, key].join(".");
}

/** Reads a dotted path out of a form's values, tolerating a missing branch. */
export function valueAtPath(values: unknown, path: string): unknown {
  let current = values;
  for (const segment of path.split(".")) {
    if (current === null || current === undefined) return undefined;
    if (Array.isArray(current)) {
      const index = Number(segment);
      if (!Number.isInteger(index)) return undefined;
      current = current[index];
    } else if (typeof current === "object") {
      current = (current as Record<string, unknown>)[segment];
    } else {
      return undefined;
    }
  }
  return current;
}

/**
 * Writes a dotted path, creating what is missing and **never mutating** what
 * is there.
 *
 * Immutable because React compares by identity: writing into the existing
 * object would leave the form holding a value it has already rendered, and the
 * screen would stop following the keystrokes. The branch shape follows the
 * next segment — a numeric one makes an array — so `items.0.sku` builds
 * `{ items: [{ sku }] }` rather than `{ items: { "0": { sku } } }`.
 */
export function setAtPath<T extends object>(values: T, path: string, value: unknown): T {
  // Each level takes the segments still to walk. When none are left the walk
  // has arrived, and what goes there is the value itself.
  const write = (node: unknown, [segment, ...rest]: readonly string[]): unknown => {
    if (segment === undefined) return value;

    if (/^\d+$/.test(segment)) {
      const array = Array.isArray(node) ? [...node] : [];
      const at = Number(segment);
      array[at] = write(array[at], rest);
      return array;
    }

    const object =
      node && typeof node === "object" && !Array.isArray(node)
        ? { ...(node as Record<string, unknown>) }
        : {};
    object[segment] = write(object[segment], rest);
    return object;
  };

  return write(values, path.split(".")) as T;
}
