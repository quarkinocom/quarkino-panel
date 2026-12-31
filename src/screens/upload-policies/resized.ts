import type { Policy, PolicyDetail } from "./policies";

type Sizes = Policy["renditionSet"];

/** The sizes last sent for a policy, where they were other than those it had. */
const sent = new Map<string, string>();

/** The same for the same sizes, whatever order their properties are in. */
const written = (set: Sizes) =>
  JSON.stringify(
    Object.entries(set ?? {})
      .map(([name, one]) => [name, Object.entries(one).toSorted(([a], [b]) => a.localeCompare(b))])
      .toSorted(([a], [b]) => String(a).localeCompare(String(b))),
  );

/** Called with what a save asks for. Whether it was kept is read off the policy afterwards. */
export function rememberSizes({ id, renditionSet }: Policy, next: Sizes) {
  if (id && written(renditionSet) !== written(next)) sent.set(id, written(next));
}

/**
 * Whether this operator has just changed the policy's sizes, so the pictures it
 * already took are still cut as before. No answer says so later: the policy keeps
 * when it was changed, and not what in it.
 */
export const justResized = ({ id, renditionSet }: PolicyDetail) =>
  id !== undefined && sent.get(id) === written(renditionSet);

/** A rebuild was asked for, or the note was read and put away. */
export const forgetSizes = (id: string) => void sent.delete(id);
