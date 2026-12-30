"use client";

import dynamic from "next/dynamic";

import { SkeletonText } from "@/components/ui/skeleton";
import { drawn } from "@/lib/pages/drawn";

/** What only one of the screen's addresses draws, so a form beside it does not carry it. */
const loading = () => <SkeletonText lines={6} />;

export const FormQuestions = drawn(
  dynamic(() => import("./FormQuestions").then((module) => module.FormQuestions), { loading }),
);
export const FormUses = drawn(
  dynamic(() => import("./FormUses").then((module) => module.FormUses), { loading }),
);

/** The dialogs, each loaded when it opens. */
export const DeleteFieldDialog = dynamic(() =>
  import("./DeleteFieldDialog").then((module) => module.DeleteFieldDialog),
);
export const DeleteFormDialog = dynamic(() =>
  import("./DeleteFormDialog").then((module) => module.DeleteFormDialog),
);
export const DisableFormDialog = dynamic(() =>
  import("./DisableFormDialog").then((module) => module.DisableFormDialog),
);
export const ExportLeadsDialog = dynamic(() =>
  import("./ExportLeadsDialog").then((module) => module.ExportLeadsDialog),
);
export const FieldFormsDialog = dynamic(() =>
  import("./field-forms").then((module) => module.FieldFormsDialog),
);
export const FieldElsewhere = dynamic(() =>
  import("./refused").then((module) => module.FieldElsewhere),
);
export const HasLeads = dynamic(() => import("./refused").then((module) => module.HasLeads));
