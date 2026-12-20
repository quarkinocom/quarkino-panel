"use client";

import { RouteError } from "@/components/common/RouteError";

/**
 * A route inside the panel failed, and the panel is still there.
 *
 * `error.tsx` wraps its segment's `page.tsx` and everything nested under it,
 * but **not the `layout.tsx` beside it** — so the sidebar, the header and the
 * bottom bar survive, and an operator whose screen just failed can still go
 * somewhere else. That placement is the whole reason this file exists
 * separately from `src/app/error.tsx`, which catches the same thing one level
 * up and loses the shell with it.
 */
export default RouteError;
