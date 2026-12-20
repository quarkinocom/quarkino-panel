import { installWindowReporting } from "@/lib/errors/client";

/**
 * Runs before hydration, so an error in the first render's effects is heard
 * too. The route boundaries report what they catch themselves; this is
 * for everything outside React.
 */
installWindowReporting();
