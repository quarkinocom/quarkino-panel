import type * as React from "react";

/** A second primitive in the allowed directory: the rule is about where. */
export function Textarea(props: React.ComponentPropsWithoutRef<"textarea">) {
  return <textarea {...props} />;
}
