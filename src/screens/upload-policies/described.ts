import type { FieldBindings } from "@/lib/pages/binding";

/** A file by its description, which is all a trial sends. */
export const described: FieldBindings = {
  name: { name: "originalName", rules: { maxLength: 512 } },
  mime: {
    name: "declaredMime",
    rules: { minLength: 3, maxLength: 255, pattern: "^[^/\\s]+/[^/\\s]+$" },
  },
  size: { name: "sizeBytes", rules: { min: 0 } },
};
