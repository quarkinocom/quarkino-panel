/**
 * An excuse that says nothing is not an excuse.
 *
 * The marker alone would turn the rule off one file at a time, which is how a
 * suppression list gets widened until it reports nothing — the objection
 * `a11y-suppressions` is built around.
 */
export function EmptyExcuse({ value }: { value: string }) {
  // form-primitive-escape: because
  return <input type="text" defaultValue={value} />;
}
