import type * as React from "react";

/** The gated primitive, in the one directory that may hold one. */
export function Input(props: React.ComponentPropsWithoutRef<"input">) {
  return <input {...props} />;
}
