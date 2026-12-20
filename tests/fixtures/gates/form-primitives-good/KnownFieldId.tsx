import { FormField } from "./components/ui/form-field";
import { Input } from "./components/ui/input";

/**
 * The supported way to have a known id, and the two shapes the rule must
 * not report.
 *
 * `controlId` sits on the field, so `FormField` mints that id *and* points its
 * `<label htmlFor>` at it — one place, and the association stays true. The
 * second field writes no id at all, which is the ordinary case and by far the
 * commonest.
 *
 * The prose here is the third shape: a comment saying `id=` is not an id, and a
 * rule that cannot tell the difference is one people delete the explanation to
 * appease.
 */
export function KnownFieldId({ value }: { value: string }) {
  return (
    <>
      {/* An `id=` in a comment, which is not a control writing one. */}
      <FormField label="Event title" controlId="event-title">
        <Input defaultValue={value} />
      </FormField>
      <FormField label="Venue">
        <Input defaultValue={value} />
      </FormField>
    </>
  );
}
