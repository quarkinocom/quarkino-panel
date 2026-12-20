import type * as React from "react";

/**
 * Enough of `FormField` for the fixture to typecheck.
 *
 * `controlId` is here because the rule's whole answer is that a known id goes
 * on the field: a stub without it would let the good fixture compile only by
 * accident, and the bad one would be refused for the wrong reason.
 */
export function FormField({
  label,
  children,
}: {
  label: React.ReactNode;
  controlId?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label>{label}</label>
      {children}
    </div>
  );
}
