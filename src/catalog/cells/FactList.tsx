import { FactList } from "@/components/ui/fact-list";
import { sampleFacts } from "@/catalog/fixtures";

import { is, type CatalogRenderer } from "../cell-kit";
import { useLocale } from "next-intl";
import { formatDay } from "@/lib/format";

/**
 * The cell's job is the two things a reader cannot see in a screenshot: that a
 * value with no strong letter in it keeps its own direction under `fa`, and
 * that a fact with nothing in it says so rather than leaving a blank line.
 *
 * So `default` carries the phone deliberately. `+98 21 0000 0000` renders
 * `0000 0000 21 98+` in an RTL line that does not set a direction per value,
 * which is the defect this component was built for — the cell is where that
 * stays proved.
 */
/**
 * A stored ISO day, drawn as a day in the reader's calendar and digits.
 * The fixture keeps the ISO string because that is what a backend sends; the
 * cell used to print it as it arrived, which is the one thing a fork copying
 * this example must not learn.
 */
function Day({ iso }: { iso: string }) {
  const locale = useLocale();
  return <time dateTime={iso}>{formatDay(iso, { locale })}</time>;
}

export const factListCell: CatalogRenderer = ({ state, variant, t }) => {
  const columns = variant.columns === "one" ? 1 : 2;
  // Not a prop of every cell below: `aligned` is the same facts beside their
  // labels, and spreading it keeps the five states one set of items.
  const layout = variant.layout === "aligned" ? ("aligned" as const) : ("stacked" as const);

  if (is(state, "empty")) {
    return (
      <FactList
        layout={layout}
        columns={columns}
        items={[
          {
            id: "phone",
            label: t("fact-phone"),
            value: undefined,
            missingReason: t("fact-no-phone"),
          },
          { id: "city", label: t("fact-city"), value: "", missingReason: t("fact-no-city") },
        ]}
      />
    );
  }

  if (is(state, "minimal")) {
    return (
      <FactList
        layout={layout}
        columns={columns}
        items={[
          {
            id: "phone",
            label: t("fact-phone"),
            value: sampleFacts.phone,
            missingReason: t("fact-no-phone"),
          },
        ]}
      />
    );
  }

  // `overflow` is one value with nothing to wrap on — the shape a record
  // actually delivers, an identifier rather than a sentence. `long` is the
  // opposite axis: ordinary values, more of them than the cell has room for.
  // Two different failures, so two different cells.
  if (is(state, "overflow")) {
    return (
      <FactList
        layout={layout}
        columns={columns}
        items={[
          {
            id: "phone",
            label: t("fact-phone"),
            value: sampleFacts.phone,
            missingReason: t("fact-no-phone"),
          },
          {
            id: "reference",
            label: t("fact-reference"),
            value: sampleFacts.referenceUnbroken,
            missingReason: t("fact-no-reference"),
          },
        ]}
      />
    );
  }

  const long = is(state, "long");

  return (
    <FactList
      layout={layout}
      columns={columns}
      items={[
        {
          id: "phone",
          label: t("fact-phone"),
          value: sampleFacts.phone,
          missingReason: t("fact-no-phone"),
        },
        {
          id: "city",
          label: t("fact-city"),
          value: long ? sampleFacts.cityLong : sampleFacts.city,
          missingReason: t("fact-no-city"),
        },
        {
          id: "email",
          label: t("fact-email"),
          value: sampleFacts.email,
          missingReason: t("fact-no-email"),
        },
        {
          id: "reference",
          label: t("fact-reference"),
          value: sampleFacts.reference,
          missingReason: t("fact-no-reference"),
        },
        ...(long
          ? [
              {
                id: "bio",
                label: t("fact-bio"),
                value: sampleFacts.bio,
                missingReason: t("fact-no-bio"),
              },
              {
                id: "joined",
                label: t("fact-joined"),
                value: <Day iso={sampleFacts.joined} />,
                missingReason: t("fact-no-joined"),
              },
            ]
          : []),
      ]}
    />
  );
};
