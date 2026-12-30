"use client";
import * as React from "react";

import { getCurrentAdmin, listRoles, listSettings } from "@/lib/api/generated/quarkino-operations";
import { useDetail } from "@/lib/api/react/hooks";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer } from "@/lib/api/shapes";

type Role = { level: number; opensPanel: boolean };

/**
 * What decides more on this screen than a permission: where the operator acts,
 * how high they stand there, and what each role is worth. Whatever is not known
 * is left out, and then the server decides.
 */
export interface Acting {
  /** Where the operator acts is still being asked. */
  pending?: boolean;
  organization?: { id?: string; isRoot?: boolean };
  level?: number;
  /** By id. Empty where the roles are closed to this operator. */
  roles?: ReadonlyMap<string, Role>;
  /** Members whose role grants something reach the back office here. */
  membersReachPanel?: boolean;
}

const REACH = "organization_members_reach_admin";
const FRESH = { staleTime: 60_000, retry: false } as const;

export function useActing(): Acting {
  const { offers } = useSession();
  const asked = useDetail<Answer<"getCurrentAdmin">>(
    "organizations-acting",
    getCurrentAdmin.path,
    "me",
    FRESH,
  );
  const me = asked.data;
  const roles = useDetail<Answer<"listRoles">>(
    "organizations-roles",
    listRoles.path,
    "roles",
    { ...FRESH, enabled: offers(listRoles) !== "no" },
    { pageSize: "100" },
  ).data;
  const settings = useDetail<Answer<"listSettings">>(
    "organizations-settings",
    listSettings.path,
    REACH,
    { ...FRESH, enabled: offers(listSettings) !== "no" },
    { q: REACH, pageSize: "20" },
  ).data;
  return React.useMemo(() => {
    const reach = settings?.settings.find(({ key }) => key === REACH);
    return {
      pending: asked.isPending,
      organization: me?.organization,
      level: me?.level,
      roles:
        roles &&
        new Map(
          roles.roles.map(({ id, level, capabilities }) => [
            id,
            { level, opensPanel: (capabilities ?? []).length > 0 },
          ]),
        ),
      membersReachPanel: reach && reach.value === true && reach.instanceValue !== false,
    };
  }, [asked.isPending, me, roles, settings]);
}

/** Whether it is the instance the operator acts for, whose alone some changes are. */
export const atRoot = ({ organization }: Acting) => organization?.isRoot !== false;

/** Whether this organisation is another than the one the operator acts in. */
export const isElsewhere = ({ organization }: Acting, id: string | undefined) =>
  Boolean(organization?.id && id) && organization?.id !== id;

/** An act on a member asks for a rank above their role's. Without the roles, the server says. */
export const outranks = ({ level, roles }: Acting, roleId: string | null | undefined) => {
  const theirs = roleId ? roles?.get(roleId) : undefined;
  return theirs === undefined || level === undefined || theirs.level < level;
};
