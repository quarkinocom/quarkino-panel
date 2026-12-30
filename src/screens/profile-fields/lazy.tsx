"use client";

import dynamic from "next/dynamic";

import { SkeletonText } from "@/components/ui/skeleton";
import { drawn } from "@/lib/pages/drawn";

/** A field's words in the other languages: a form of its own, beside the field's. */
const loading = () => <SkeletonText lines={6} />;

export const FieldTranslations = drawn(
  dynamic(() => import("./FieldTranslations").then((module) => module.FieldTranslations), {
    loading,
  }),
);

/** The dialogs, each loaded when it opens. */
export const AnsweredFieldDialog = dynamic(() =>
  import("./AnsweredFieldDialog").then((module) => module.AnsweredFieldDialog),
);
