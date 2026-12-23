"use client";

import dynamic from "next/dynamic";

import { Skeleton } from "@/components/ui/skeleton";

/**
 * The registry's rarely drawn controls, each fetched when a form draws it.
 *
 * Every form route registers every type, so every control a registration names
 * statically is in the first load of every form, whether the form has that
 * field or not. Most forms are text, numbers, choices and switches; these are
 * the ones that bring a subsystem with them: the time picker, the uploader, the
 * reference and taxonomy pickers, and the composite inputs. Their empty values,
 * parsers and checks stay in the registrations, so a form validates and submits
 * the same before a control has arrived.
 *
 * `ssr` stays on: a form that draws one of these on the server still sends it
 * with the page, and the placeholder is only seen on a client-side visit.
 */

/** A control's height, until the control arrives. */
function ControlPlaceholder() {
  return <Skeleton className="rounded-control h-11 w-full" />;
}

/** The uploader's drop zone is taller than a line. */
function AreaPlaceholder() {
  return <Skeleton className="rounded-control h-32 w-full" />;
}

export const MediaField = dynamic(
  () => import("./MediaField").then((module) => module.MediaField),
  { loading: AreaPlaceholder },
);

export const ReferenceField = dynamic(
  () => import("./ReferenceField").then((module) => module.ReferenceField),
  { loading: ControlPlaceholder },
);

export const TaxonomyField = dynamic(
  () => import("./TaxonomyField").then((module) => module.TaxonomyField),
  { loading: AreaPlaceholder },
);

export const DateTimeField = dynamic(
  () => import("./DateTimeField").then((module) => module.DateTimeField),
  { loading: ControlPlaceholder },
);

export const ColorField = dynamic(
  () => import("./ColorField").then((module) => module.ColorField),
  { loading: ControlPlaceholder },
);

export const KeyValueField = dynamic(
  () => import("./KeyValueField").then((module) => module.KeyValueField),
  { loading: AreaPlaceholder },
);

export const TranslationsField = dynamic(
  () => import("./TranslationsField").then((module) => module.TranslationsField),
  { loading: AreaPlaceholder },
);

export const RangeField = dynamic(
  () => import("./RangeField").then((module) => module.RangeField),
  { loading: ControlPlaceholder },
);
