import { Input } from "./components/ui/input";

/**
 * Composing the gated primitive is fine anywhere, and this is the half the
 * rule must not break: it inherits the tokens, the focus ring and the
 * catalogue entry.
 *
 * The prose below is the other half. A comment naming `<input>`, `<select>` or
 * `<textarea>` is not a control, and a rule that cannot tell the difference is
 * one people delete the explanation to appease.
 */
export function ComposedControl({ value }: { value: string }) {
  // Never reach past this to a raw <input>: see the note above.
  return <Input type="text" defaultValue={value} />;
}
