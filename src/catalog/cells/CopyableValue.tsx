import { CopyableValue } from "@/components/ui/copyable-value";
import { sampleIdentifier, sampleReference } from "@/catalog/fixtures";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * `confirmed` is deliberately not declared.
 *
 * It belongs to `CopyButton`, whose own entry records why a catalogue cell
 * cannot reach it — the confirmation only exists after a clipboard write
 * resolves, and a preview frame has no origin permission to write. Declaring it
 * here would be a second exemption for one fact, which is the shape the catalogue rules out.
 */
export const copyableValueCell: CatalogRenderer = ({ state, t }) =>
  is(state, "empty") ? (
    <CopyableValue
      value={null}
      absent={t("missing-reason")}
      copyLabel={t("copy")}
      copiedLabel={t("copied")}
    />
  ) : (
    // The box a column would have given it. `overflow` is a forty-character
    // value with no break opportunity anywhere in it — the case where the
    // ellipsis has to appear *and* the copy control has to survive, because
    // the whole argument for clipping a code is that the whole of it stays one
    // press away.
    <div className="w-56 max-w-full">
      <CopyableValue
        value={is(state, "overflow") ? sampleIdentifier : sampleReference}
        copyLabel={t("copy")}
        copiedLabel={t("copied")}
      />
    </div>
  );
