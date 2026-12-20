// Each of these reaches above the primitive layer.
import { PortalRoot } from "@/components/common/PortalRoot";
import { localeDirection } from "@/i18n/config";
import { navSections } from "../../config/navigation";

export const lazyChrome = () => import("@/layout/AppHeader");
export { PortalRoot, localeDirection, navSections };
