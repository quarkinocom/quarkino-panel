import { isAppError } from "@/lib/api/app-error";

/**
 * The field errors a failed submit carries, and the first field to take the
 * operator to, or `null` when it carries none.
 *
 * `null` means *not a field error*, and a form hands it back to its caller
 * rather than showing nothing. That includes an `AppError` whose `fields` is
 * `{}`: the adapter never builds one (`flattenFields` returns `undefined` for
 * nothing), but an `onSubmit` can, and the type allows it. `SchemaForm` used to
 * catch that case, set zero field issues and say nothing at all.
 */
export function serverFieldIssues(
  error: unknown,
): { fields: Record<string, string>; first: string } | null {
  if (!isAppError(error) || !error.fields) return null;
  const [first] = Object.keys(error.fields);
  return first === undefined ? null : { fields: error.fields, first };
}
