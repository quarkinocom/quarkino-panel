"use client";

import * as React from "react";

import type { ComboboxOption } from "@/components/ui/combobox";
import type { MediaAsset } from "@/lib/media/policy";

/** One node of a vocabulary. Children make it a tree; a flat list is a tree of depth one. */
export interface TaxonomyNode {
  id: string;
  /** Server text, already localised. */
  label: string;
  children?: TaxonomyNode[];
}

/**
 * The things the complex field types need from a server, supplied by the
 * caller.
 *
 * The base is not allowed to know an endpoint — that is the phase-3 boundary,
 * and it is why `DataTable` does not fetch either. Uploading, searching for a
 * REFERENCE and reading a TAXONOMY tree all need one, so they arrive here and
 * the controls cannot tell which product answered.
 *
 * Every service is optional, and a control whose service is missing says so
 * rather than rendering a dead affordance. A fork that has no media endpoint
 * should get a field that explains itself, not an upload button that fails.
 */
export interface FieldServices {
  upload?: (
    file: File,
    options: { signal?: AbortSignal; onProgress?: (fraction: number) => void },
  ) => Promise<MediaAsset>;
  /**
   * A file put straight into a document's text, answered with the address the
   * text is to point at. A RICHTEXT's own uploads go here before `upload`.
   *
   * It exists apart from `upload` because a server may keep a lighter answer
   * for this, and because the address is the server's word on how a document
   * names the file: one that finds a file's uses by searching documents for its
   * id has to be handed an address that carries the id, and only the server
   * knows its own addresses. Absent, a RICHTEXT falls back to `upload`.
   */
  embed?: (file: File) => Promise<string>;
  /**
   * `resource` comes from the field's own `config` — the base names none. The
   * contract matches `Combobox`'s own fetcher: `limit` so the cap reaches the
   * server, `signal` so a superseded keystroke cannot land on a fresher one.
   */
  search?: (args: {
    resource: string;
    query: string;
    limit: number;
    signal?: AbortSignal;
  }) => Promise<ComboboxOption[]>;
  taxonomy?: (args: { vocabulary: string; signal?: AbortSignal }) => Promise<TaxonomyNode[]>;
  /**
   * The files already in the library, newest first, narrowed by what was
   * typed. What a RICHTEXT's picture comes from before anybody uploads a new
   * one — so a document points at the file the library manages rather than at
   * a second copy of it.
   */
  library?: (args: {
    query: string;
    kind: "image";
    limit: number;
    signal?: AbortSignal;
  }) => Promise<MediaAsset[]>;
}

const FieldServicesContext = React.createContext<FieldServices>({});

export function FieldServicesProvider({
  services,
  children,
}: {
  services: FieldServices;
  children: React.ReactNode;
}) {
  return <FieldServicesContext.Provider value={services}>{children}</FieldServicesContext.Provider>;
}

export function useFieldServices(): FieldServices {
  return React.useContext(FieldServicesContext);
}
