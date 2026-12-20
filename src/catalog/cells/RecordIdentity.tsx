import { Avatar } from "@/components/ui/avatar";
import { RecordIdentity } from "@/components/ui/record-identity";
import { sampleIdentifier, samplePerson } from "@/catalog/fixtures";
import { is, type CatalogRenderer } from "../cell-kit";

/**
 * Four states, and the two size ones are what the component is actually for.
 *
 * `minimal` is a record with no picture and nothing to say about it — the case
 * that decides whether the component reserves a square nobody filled.
 * `long` is a name that has to be clipped; `overflow` is one with **no break
 * opportunity anywhere in it**, which is the shape that takes a page's
 * horizontal scroll with it when a flex child is missing `min-w-0`.
 */
export const recordIdentityCell: CatalogRenderer = ({ state, t }) => {
  const minimal = is(state, "minimal");
  const long = is(state, "long");
  const overflow = is(state, "overflow");

  const primary = overflow ? sampleIdentifier : long ? t("long-record") : samplePerson.name;

  return (
    // A cell has the width its column gives it, and nothing here has a column.
    // Without a box to be too wide for, a name that should clip simply makes
    // the cell wider and `overflow` demonstrates nothing — which is the
    // whole finding. `Progress`'s cell stands its bar in the same box and for
    // the same reason.
    <div className="w-56 max-w-full">
      <RecordIdentity
        media={
          minimal ? undefined : (
            <Avatar name={samplePerson.name} src={samplePerson.avatar} size="small" />
          )
        }
        primary={primary}
        title={primary}
        secondary={minimal ? undefined : long ? t("long-option") : samplePerson.email}
      />
    </div>
  );
};
