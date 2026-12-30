import type * as React from "react";

/**
 * A lazily loaded part as a function component, which is what a page's slots take and
 * what `dynamic` alone is not to the type checker. The `dynamic` stays at the call, where
 * the build looks for it.
 */
export function drawn<P extends object>(Loaded: React.ComponentType<P>) {
  return function Drawn(props: P) {
    return <Loaded {...props} />;
  };
}
