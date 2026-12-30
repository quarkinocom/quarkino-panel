import type { Answer, Row } from "@/lib/api/shapes";

export type Policy = Row<"listUploadPolicies", "policies">;
export type PolicyDetail = NonNullable<Answer<"getUploadPolicy">["policy"]>;
export type Regeneration = NonNullable<PolicyDetail["regeneration"]>;

/** Whether a rebuild has yet to end, so that it is worth asking about again. */
export const rebuilding = ({ status }: Pick<Regeneration, "status">): boolean =>
  status === "queued" || status === "running";
