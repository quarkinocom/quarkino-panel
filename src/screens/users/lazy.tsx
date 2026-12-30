"use client";

import dynamic from "next/dynamic";

import { SkeletonText } from "@/components/ui/skeleton";
import { drawn } from "@/lib/pages/drawn";

/** What only an account's own page draws, so the list and a new account do not carry it. */
const loading = () => <SkeletonText lines={6} />;

export const AddressBook = drawn(
  dynamic(() => import("./AddressBook").then((module) => module.AddressBook), { loading }),
);
export const CustomerGroups = drawn(
  dynamic(() => import("./CustomerGroups").then((module) => module.CustomerGroups), { loading }),
);
export const Identities = drawn(
  dynamic(() => import("./Identities").then((module) => module.Identities), { loading }),
);
export const PersonFigures = drawn(
  dynamic(() => import("./PersonFigures").then((module) => module.PersonFigures), { loading }),
);
export const PrivacyRequests = drawn(
  dynamic(() => import("./PrivacyRequests").then((module) => module.PrivacyRequests), { loading }),
);
export const UserRoles = drawn(
  dynamic(() => import("./UserRoles").then((module) => module.UserRoles), { loading }),
);

/** The dialogs, each loaded when it opens. */
export const AbsorbDialog = dynamic(() =>
  import("./AbsorbDialog").then((module) => module.AbsorbDialog),
);
export const DeactivateDialog = dynamic(() =>
  import("./account-dialogs").then((module) => module.DeactivateDialog),
);
export const DemoteDialog = dynamic(() =>
  import("./account-dialogs").then((module) => module.DemoteDialog),
);
export const DeleteUserDialog = dynamic(() =>
  import("./DeleteUserDialog").then((module) => module.DeleteUserDialog),
);
export const MakeAdminDialog = dynamic(() =>
  import("./MakeAdminDialog").then((module) => module.MakeAdminDialog),
);
export const RolesDialog = dynamic(() =>
  import("./RolesDialog").then((module) => module.RolesDialog),
);
