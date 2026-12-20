"use client";

import * as React from "react";

import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/cn";

export interface SectionNavItem {
  /** The id of the element the link jumps to. */
  id: string;
  /** Already translated. */
  label: string;
}

export interface SectionNavProps {
  sections: readonly SectionNavItem[];
  /** The navigation's accessible name, translated. Two of these on one page must differ. */
  label: string;
  className?: string;
}

/**
 * The sections of one long page, and which of them is on screen.
 *
 * **Links, not tabs.** Every section is on the page at once and a reader can
 * scroll through all of them; tabs would hide all but one and claim a
 * relationship the page does not have. So each entry is an in-page link, and
 * the one whose section is being read carries `aria-current="location"` —
 * which is what that value is for.
 *
 * **Sticky from `lg`, and a select below it.** On a wide screen the list sits
 * beside the sections and stays in view; on a narrow one there is no room
 * beside anything, and a column of links above the page would push the first
 * section below the fold. The select jumps and reads the same current section.
 *
 * Which section is current is measured, not tracked from clicks: the last one
 * whose top has passed the upper third of the viewport. A click that scrolls
 * to a short final section would otherwise leave the previous one marked,
 * because the short one can never reach the top.
 */
export function SectionNav({ sections, label, className }: SectionNavProps) {
  const [current, setCurrent] = React.useState(sections[0]?.id ?? "");
  const ids = sections.map((section) => section.id).join("\n");

  React.useEffect(() => {
    const list = ids.split("\n").filter(Boolean);
    const measure = () => {
      const line = window.innerHeight / 3;
      let found = list[0] ?? "";
      for (const id of list) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= line) found = id;
      }
      // At the bottom of the page the last section is current, however short.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
        found = list.at(-1) ?? found;
      }
      setCurrent(found);
    };
    // After the first layout rather than during the effect, so the reading is
    // of a page that has been laid out.
    const frame = requestAnimationFrame(measure);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [ids]);

  const jump = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ block: "start" });
    // Focus follows, so the next Tab starts inside the section that was asked
    // for rather than back in the navigation.
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    history.replaceState(null, "", `#${id}`);
  };

  return (
    <nav aria-label={label} className={cn("lg:sticky lg:top-24 lg:self-start", className)}>
      {/* The wrapper takes the breakpoint, not the select: `NativeSelect`
          draws its chevron beside the element, and hiding the element alone
          left the chevron standing on its own. */}
      <div className="lg:hidden">
        <NativeSelect
          aria-label={label}
          value={current}
          onChange={(event) => jump(event.target.value)}
        >
          {sections.map((section) => (
            <option key={section.id} value={section.id}>
              {section.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <ul className="hidden flex-col gap-0.5 lg:flex">
        {sections.map((section) => {
          const active = section.id === current;
          return (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                aria-current={active ? "location" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  jump(section.id);
                }}
                className={cn(
                  "rounded-control text-theme-sm block px-3 py-2 transition-colors",
                  "focus-visible:outline-ring focus-visible:outline-2 focus-visible:outline-offset-2",
                  "pointer-coarse:flex pointer-coarse:min-h-(--tap-target) pointer-coarse:items-center",
                  active
                    ? "bg-primary-subtle text-primary-strong font-medium"
                    : "text-foreground-muted hover:bg-surface-raised hover:text-foreground",
                )}
              >
                {section.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
