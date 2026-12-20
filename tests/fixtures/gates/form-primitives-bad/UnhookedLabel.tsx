import { FormField } from "./components/ui/form-field";
import { Input } from "./components/ui/input";

/**
 * A control that writes its own id inside a `FormField`.
 *
 * `useFormField` is spread first and `{...props}` after it, so this `id` wins
 * and the `<label htmlFor>` above goes on naming the generated one — an element
 * that no longer exists. The control has no accessible name, and the only thing
 * in the repository that has ever reported it is an axe sweep of the page it
 * happens to be on.
 *
 * Two of them, on two different controls, so the rule is not proved on one tag.
 */
export function UnhookedLabel({ value }: { value: string }) {
  return (
    <>
      <FormField label="Event title">
        <Input id="event-title" defaultValue={value} />
      </FormField>
      <FormField label="Venue" required>
        <Input id={"venue"} defaultValue={value} />
      </FormField>
    </>
  );
}
