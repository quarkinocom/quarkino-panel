import * as React from "react";
import { sampleEditorDocument, sampleEditorOverflow } from "@/catalog/fixtures";
import { Editor } from "@/components/ui/editor";
import { FormField } from "@/components/ui/form-field";
import { is, type CatalogRenderer, type RenderArgs } from "../cell-kit";

/**
 * The editor, in the states a form control has.
 *
 * The upload handlers are supplied here so the image and video controls are
 * *present* in the catalogue — they resolve to a bundled sample rather than
 * uploading anything, because the base names no endpoint and a catalogue that
 * needed one would not render. A screen that passes no handler gets a toolbar
 * without those two buttons, which is the honest rendering of "this fork has
 * nowhere to put a file".
 */
function EditorCell({ state, t }: RenderArgs) {
  const [value, setValue] = React.useState(() =>
    is(state, "filled", "invalid", "read-only")
      ? sampleEditorDocument
      : is(state, "overflow")
        ? sampleEditorOverflow
        : "",
  );

  return (
    <FormField
      label={t("notes")}
      error={is(state, "invalid") ? t("field-error") : undefined}
      required={is(state, "required")}
      className="w-full"
    >
      <Editor
        value={value}
        onChange={setValue}
        placeholder={t("placeholder")}
        disabled={is(state, "disabled")}
        readOnly={is(state, "read-only")}
        invalid={is(state, "invalid")}
        minHeight={160}
        onUploadImage={async () => "/images/grid-image/image-01.png"}
        onUploadVideo={async () => "/images/grid-image/image-01.png"}
        onSearchImages={searchSample}
      />
    </FormField>
  );
}

/** A library of two, so the chooser has something to browse in the catalogue. */
const LIBRARY = ["/images/grid-image/image-01.png", "/images/cards/card-01.png"].map((src) => ({
  id: src,
  src,
  // A file is called by its own name, which is data rather than a word.
  name: src.slice(src.lastIndexOf("/") + 1),
}));
const searchSample = async ({ query }: { query: string }) =>
  LIBRARY.filter(({ name }) => name.includes(query.trim()));

export const editorCell: CatalogRenderer = (args) => <EditorCell {...args} />;
