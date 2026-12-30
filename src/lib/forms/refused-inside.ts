"use client";
import * as React from "react";

/**
 * What the server's last refusal said of places inside a field, by the path it
 * gave: `rules[0].config.maxTotal`. A control that draws several settings in one
 * field marks each where it is; the form itself knows only the field.
 */
export const RefusedInside = React.createContext<Readonly<Record<string, string>>>({});

/** Those of one field, by what follows its name. */
export function useRefusedInside(name: string): Readonly<Record<string, string>> {
  const all = React.useContext(RefusedInside);
  return React.useMemo(
    () =>
      Object.fromEntries(
        Object.entries(all).flatMap(([path, message]) =>
          path.startsWith(`${name}[`) || path.startsWith(`${name}.`)
            ? [[path.slice(name.length), message]]
            : [],
        ),
      ),
    [all, name],
  );
}
