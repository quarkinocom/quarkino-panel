/**
 * An answer that is a file rather than JSON: an export, a receipt, a document.
 *
 * It is read whole and saved from memory, not opened at its address. A failure
 * is then the page's to say, a refresh or a step-up runs as for any other call,
 * and an uploaded file is never shown as a page of the panel's own origin.
 */
export interface FileAnswer {
  blob: Blob;
  /** What the server calls it. */
  name: string;
}

export const isFileAnswer = (value: unknown): value is FileAnswer =>
  typeof value === "object" && value !== null && "blob" in value && value.blob instanceof Blob;

/** The name in a `Content-Disposition`, without any path in front of it. */
export function fileNameOf(disposition: string | null): string {
  const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(disposition ?? "")?.[1];
  const plain = /filename\s*=\s*(?:"([^"]*)"|([^;]+))/i.exec(disposition ?? "");
  let name = plain?.[1] ?? plain?.[2] ?? "";
  if (encoded) {
    try {
      name = decodeURIComponent(encoded.trim());
    } catch {
      // Badly encoded: the plain name is what is left.
    }
  }
  return name.trim().split(/[\\/]/).pop() || "download";
}

/** Hands the file to the browser to keep. */
export function saveFile({ blob, name }: FileAnswer): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Not at once: a browser may still be reading it when `click` returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
