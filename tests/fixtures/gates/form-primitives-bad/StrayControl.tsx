/**
 * A second form primitive, outside `src/components/ui/` — the shape
 * `src/components/form/` had. The name is deliberately not "Input": the rule
 * is about the element, because a name rule is one rename away from blind.
 */
export function StrayControl({ value }: { value: string }) {
  return (
    <label>
      Stray
      <input type="text" defaultValue={value} />
    </label>
  );
}
