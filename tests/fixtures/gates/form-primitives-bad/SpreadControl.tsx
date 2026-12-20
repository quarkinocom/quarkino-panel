/**
 * The same offence written the way anybody actually writes JSX: the tag opens
 * on one line and its attributes are on the next.
 *
 * This is the shape the rule could not see. Its boundary consumed the
 * character after the element name, and a line ending in `<input` has none —
 * so a file exactly like this reported clean while two of its fields had no
 * accessible name at all (#191, correcting #190).
 */
export function SpreadControl({ value }: { value: string; onChange: () => void }) {
  return (
    <input
      type="tel"
      inputMode="tel"
      autoComplete="tel-national"
      placeholder="A tag with enough attributes that no formatter will fold it onto one line"
      defaultValue={value}
    />
  );
}
