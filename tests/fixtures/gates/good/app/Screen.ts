// A screen names its own product's operations. A component would take them as
// props, which is why only `app/` and `screens/` may import the table and its shapes.
import { getCurrentAdmin } from "@/lib/api/generated/quarkino-operations";
import type { Answer } from "@/lib/api/shapes";

export const screenOperation = getCurrentAdmin;
export type ScreenAnswer = Answer<"getCurrentAdmin">;
