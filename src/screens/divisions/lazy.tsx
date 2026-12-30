"use client";

import dynamic from "next/dynamic";

import { SkeletonText } from "@/components/ui/skeleton";
import { drawn } from "@/lib/pages/drawn";

/** The tree with its packs, and what only one place's page draws. */
const loading = () => <SkeletonText lines={6} />;

export const DivisionsPage = drawn(
  dynamic(() => import("./DivisionsPage").then((module) => module.DivisionsPage), { loading }),
);
export const Ancestors = drawn(
  dynamic(() => import("./Ancestors").then((module) => module.Ancestors), { loading }),
);
export const PlaceHistory = drawn(
  dynamic(() => import("./PlaceHistory").then((module) => module.PlaceHistory), { loading }),
);

/** The dialogs, each loaded when it opens. */
export const DeleteRefusedDialog = dynamic(() =>
  import("./DeleteRefusedDialog").then((module) => module.DeleteRefusedDialog),
);
export const ExportPlacesDialog = dynamic(() =>
  import("./ExportPlacesDialog").then((module) => module.ExportPlacesDialog),
);
export const ReorderDialog = dynamic(() =>
  import("./ReorderDialog").then((module) => module.ReorderDialog),
);
export const AdoptPackDialog = dynamic(() =>
  import("./pack-dialogs").then((module) => module.AdoptPackDialog),
);
export const InstallPackDialog = dynamic(() =>
  import("./pack-dialogs").then((module) => module.InstallPackDialog),
);
export const PackDialog = dynamic(() =>
  import("./pack-dialogs").then((module) => module.PackDialog),
);
export const UninstallPackDialog = dynamic(() =>
  import("./pack-dialogs").then((module) => module.UninstallPackDialog),
);
export const UpdatePackDialog = dynamic(() =>
  import("./pack-dialogs").then((module) => module.UpdatePackDialog),
);
