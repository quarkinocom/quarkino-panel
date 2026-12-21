import {
  applyImportJob,
  downloadImportFailures,
  downloadImportTemplate,
  listImportJobRecords,
  listImporters,
  previewImportJob,
} from "../generated/quarkino-operations.ts";
import type { Answer, Body, Row } from "../shapes.ts";
import { file, ok, paged, refuse, type FixtureAnswer } from "./screen-answers.ts";

type Importer = Row<"listImporters", "importers">;
type Touched = Row<"listImportJobRecords", "records">;

const IMPORTERS: Importer[] = [
  {
    key: "catalog.prices",
    label: "Prices",
    description: "The price of each product in each price context.",
    matchColumns: ["sku", "context"],
    columns: [
      { key: "sku", label: "SKU", type: "text" },
      { key: "context", label: "Context", type: "text" },
      { key: "price", label: "Price", type: "money" },
    ],
    columnParams: [],
  },
  {
    key: "catalog.redirects",
    label: "Redirects",
    description: "Old addresses and where they lead.",
    matchColumns: ["from"],
    columns: [
      { key: "from", label: "From", type: "text" },
      { key: "to", label: "To", type: "text" },
    ],
    columnParams: [],
  },
];

const TOKEN = "preview-token-0123456789abcdef";

const PREVIEW: Answer<"previewImportJob"> = {
  previewToken: TOKEN,
  summary: {
    totalRows: 53,
    counts: { create: 12, update: 36, skip: 3, error: 2 },
    extraColumns: ["note"],
    missingOptional: ["validTo"],
    samples: {
      error: [
        {
          action: "error",
          rowNumber: 7,
          errors: [{ column: "price", key: "transfer.import.invalid_money", value: "abc" }],
        },
        {
          action: "error",
          rowNumber: 19,
          errors: [{ column: "sku", key: "transfer.import.unknown_record", value: "zzz" }],
        },
      ],
    },
  },
};

const TOUCHED: Touched[] = [
  { rowNumber: 2, targetType: "redirect", targetId: "rd_1", id: "tc_1", action: "CREATE" },
  { rowNumber: 3, targetType: "redirect", targetId: "rd_2", id: "tc_2", action: "UPDATE" },
];

export function importAnswers(): FixtureAnswer[] {
  return [
    [listImporters, () => ok({ importers: IMPORTERS })],
    [previewImportJob, () => ok(PREVIEW)],
    [
      applyImportJob,
      ({ body }) => {
        const asked = body as Body<"applyImportJob">;
        if (asked.previewToken !== TOKEN) {
          return refuse(
            400,
            "BAD_REQUEST",
            "transfer.import.preview.expired",
            "The preview has expired; check the file again.",
          );
        }
        return ok({
          mode: asked.mode ?? "all_or_nothing",
          counts: { created: 12, updated: 36, skipped: 3, failed: 2 },
          failedRows: 2,
          abortedWithoutWriting: false,
        } satisfies Answer<"applyImportJob">);
      },
    ],
    [listImportJobRecords, (request) => paged("records", TOUCHED, request)],
    [downloadImportFailures, () => file("redirects-refused.csv", "from,to,reason\n/a,/b,bad\n")],
    [
      downloadImportTemplate,
      () => file("prices-template.csv", "sku,context,price\nA1,retail,100\n"),
    ],
  ];
}
