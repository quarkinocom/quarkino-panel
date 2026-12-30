"use client";
import { getCurrentAdmin } from "@/lib/api/generated/quarkino-operations";
import { useDetail } from "@/lib/api/react/hooks";
import { useSession } from "@/lib/api/react/SessionProvider";
import type { Answer } from "@/lib/api/shapes";

import { holdsAll } from "./capabilities";

/** Whether this operator may give a role: one below their own rank, with nothing in it they lack. */
export type MayGive = (role: { level: number; capabilities: readonly string[] }) => boolean;

export function useMayGive(): MayGive {
  const mine = useSession().session?.capabilities;
  const level = useDetail<Answer<"getCurrentAdmin">>("roles-giving", getCurrentAdmin.path, "me", {
    staleTime: 60_000,
    retry: false,
  }).data?.level;
  // Until the rank is known, what is held decides; the server has the last word.
  return (role) => holdsAll(mine, role.capabilities) && (level === undefined || role.level < level);
}
