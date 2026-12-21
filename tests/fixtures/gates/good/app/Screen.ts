// A screen names its own product's operations. A component would take them as
// props, which is why only `app/` may import the table.
import { getCurrentAdmin } from "@/lib/api/generated/quarkino-operations";

export const screenOperation = getCurrentAdmin;
