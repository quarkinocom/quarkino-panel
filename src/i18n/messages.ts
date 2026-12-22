import { routeScopedNamespaces } from "./config";

export type Messages = Record<string, unknown>;

const isObject = (value: unknown): value is Messages =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The catalogue without the namespaces a route hands over itself. */
export function shellMessages(all: Messages): Messages {
  const scoped = new Set<string>(routeScopedNamespaces);
  return Object.fromEntries(Object.entries(all).filter(([key]) => !scoped.has(key)));
}

/**
 * Only the dotted paths asked for, each kept at its place in the tree:
 * `pickMessages(all, ["a.b"])` is `{ a: { b: … } }`.
 * A path the catalogue does not have is left out rather than invented.
 */
export function pickMessages(all: Messages, paths: readonly string[]): Messages {
  const picked: Messages = {};
  for (const path of paths) {
    const keys = path.split(".");
    let source: unknown = all;
    for (const key of keys) source = isObject(source) ? source[key] : undefined;
    if (source === undefined) continue;
    let target = picked;
    for (const key of keys.slice(0, -1)) {
      if (!isObject(target[key])) target[key] = {};
      target = target[key] as Messages;
    }
    target[keys[keys.length - 1]!] = source;
  }
  return picked;
}

/** `extra` laid over `base`, objects merged key by key; neither is changed. */
export function mergeMessages(base: Messages, extra: Messages): Messages {
  const merged: Messages = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    const under = merged[key];
    merged[key] = isObject(under) && isObject(value) ? mergeMessages(under, value) : value;
  }
  return merged;
}
