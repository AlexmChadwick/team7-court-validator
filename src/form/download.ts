/** The official blank PO-0100 and saving the filled copy. Both run in the browser; nothing is uploaded. */

let blankPdf: Promise<Uint8Array> | null = null;

/** The official blank PO-0100, bundled with the site. It is fetched from this site only, once. */
export function loadBlankPo0100(): Promise<Uint8Array> {
  blankPdf ??= import("./po0100-blank.pdf?url")
    .then(({ default: url }) => fetch(url))
    .then((response) => {
      if (!response.ok) throw new Error(`Blank form did not load (${response.status})`);
      return response.arrayBuffer();
    })
    .then((buffer) => new Uint8Array(buffer))
    .catch((error: unknown) => {
      blankPdf = null;
      throw error;
    });
  return blankPdf;
}

export const DOWNLOAD_NAME = "PO-0100-petition.pdf";

export function saveFile(bytes: Uint8Array) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const url = URL.createObjectURL(new Blob([copy], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = DOWNLOAD_NAME;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const FILL_FAILED_MESSAGES = {
  blank: "The blank official PDF failed to load. Check your internet connection or reload the page and try again.",
  create: "The browser failed to make the file. Try again, or try a current Chrome, Edge, Firefox, or Safari.",
} as const;
