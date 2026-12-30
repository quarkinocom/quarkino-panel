import type { Body } from "@/lib/api/shapes";
import type { FieldMetadata, FormValues } from "@/lib/forms/types";
import type { FieldChoice, Reading } from "@/lib/pages/binding";

import type { Entry } from "./entries";

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const inside = (values: FormValues, group: string) => (values[group] ?? {}) as FormValues;

/**
 * Where a refusal belongs that says no field's name, by its key; and where the
 * form keeps a field the server names, by that name.
 */
export const REFUSALS = {
  "entry.slug_exists": "basics.slug",
  "entry.restriction_excludes_you": "settings.roles",
  title: "basics.title",
  slug: "basics.slug",
  visibleToRoleIds: "settings.roles",
  isTemplate: "settings.isTemplate",
  sortOrder: "settings.sortOrder",
};

/** What every entry has, whatever its type: its name and address. */
export function basics({ words }: Reading): FieldMetadata[] {
  return [
    {
      key: "basics",
      type: "GROUP",
      label: words("basics"),
      required: false,
      fields: [
        { key: "title", type: "TEXT", label: words("title"), required: true },
        {
          key: "slug",
          type: "PAGE_LATIN",
          label: words("slug"),
          help: words("slug-help"),
          required: true,
        },
      ],
    },
  ];
}

/** How it is found, and who sees it. */
export function around(
  { words }: Reading,
  /** `undefined` where the operator may not read the roles. */
  roles: readonly FieldChoice[] | undefined,
): FieldMetadata[] {
  return [
    {
      key: "seo",
      type: "GROUP",
      label: words("seo"),
      required: false,
      fields: [
        {
          key: "metaTitle",
          type: "TEXT",
          label: words("seo-title"),
          required: false,
          config: { maxLength: 120 },
        },
        {
          key: "metaDescription",
          type: "TEXTAREA",
          label: words("seo-description"),
          required: false,
          config: { maxLength: 320 },
        },
        { key: "noindex", type: "BOOLEAN", label: words("noindex"), required: false },
      ],
    },
    {
      key: "settings",
      type: "GROUP",
      label: words("settings"),
      required: false,
      fields: [
        ...(roles
          ? [
              {
                key: "roles",
                type: "MULTISELECT",
                label: words("roles"),
                help: words("roles-help"),
                required: false,
                config: { options: roles },
              },
            ]
          : []),
        {
          key: "isTemplate",
          type: "BOOLEAN",
          label: words("is-template"),
          help: words("is-template-help"),
          required: false,
        },
        {
          key: "sortOrder",
          type: "NUMBER",
          label: words("sort-order"),
          required: false,
          config: { min: 0 },
        },
      ],
    },
  ];
}

export const heldAround = (entry?: Entry): FormValues => ({
  basics: { title: entry?.title, slug: entry?.slug },
  seo: {
    // The two names an older panel wrote them under.
    metaTitle: entry?.seo?.metaTitle ?? entry?.seo?.title,
    metaDescription: entry?.seo?.metaDescription ?? entry?.seo?.description,
    noindex: entry?.seo?.noindex,
  },
  settings: {
    roles: entry?.visibleToRoleIds,
    isTemplate: entry?.isTemplate,
    sortOrder: entry?.sortOrder,
  },
});

const seoOf = (values: FormValues) => {
  const { metaTitle, metaDescription, noindex } = inside(values, "seo");
  return {
    metaTitle: text(metaTitle) || null,
    metaDescription: text(metaDescription) || null,
    noindex: noindex === true,
  };
};

/** A new entry. `sortOrder` is left to the server where nobody wrote one. */
export function entryBody(
  values: FormValues,
  data: Record<string, unknown> | undefined,
  { typeId, locale }: { typeId: string; locale: string },
): Body<"createEntry"> {
  const { title, slug } = inside(values, "basics");
  const { roles, isTemplate, sortOrder } = inside(values, "settings");
  const chosen = Array.isArray(roles) ? (roles as string[]) : [];
  return {
    contentTypeId: typeId,
    locale,
    title: text(title),
    slug: text(slug),
    data: data ?? {},
    seo: seoOf(values),
    isTemplate: isTemplate === true,
    ...(chosen.length > 0 && { visibleToRoleIds: chosen }),
    ...(typeof sortOrder === "number" && { sortOrder }),
  };
}

/** Only what changed: two people who touch different parts do not undo each other. */
export function entryChanges(
  values: FormValues,
  data: Record<string, unknown> | undefined,
  entry: Entry,
): Body<"updateEntry"> {
  const { title, slug } = inside(values, "basics");
  const { roles, isTemplate, sortOrder } = inside(values, "settings");
  const seo = seoOf(values);
  const before = seoOf(heldAround(entry));
  const chosen = Array.isArray(roles) ? (roles as string[]) : undefined;
  const were = entry.visibleToRoleIds ?? [];
  const { title: _title, description: _description, ...kept } = entry.seo ?? {};
  return {
    ...(text(title) !== entry.title && { title: text(title) }),
    ...(text(slug) !== entry.slug && { slug: text(slug) }),
    ...(data && { data }),
    ...(JSON.stringify(seo) !== JSON.stringify(before) && { seo: { ...kept, ...seo } }),
    ...((isTemplate === true) !== (entry.isTemplate === true) && {
      isTemplate: isTemplate === true,
    }),
    ...(typeof sortOrder === "number" && sortOrder !== entry.sortOrder && { sortOrder }),
    ...(chosen &&
      JSON.stringify(chosen.toSorted()) !== JSON.stringify(were.toSorted()) && {
        visibleToRoleIds: chosen,
      }),
  };
}
