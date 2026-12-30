"use client";
import { RecordHistory } from "../audit/RecordHistory";
import type { Document } from "./documents";

/** Who wrote, published or changed what of the document, from the audit log. */
export const DocumentHistory = ({ record: { key } }: { record: Document }) => (
  <RecordHistory targetType="terms_document" targetId={key} />
);
