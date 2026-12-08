/**
 * The handwriting reader is off unless the build sets VITE_HANDWRITING_READER=1.
 * Unset, empty, and any other value keep it off. This is the only place the variable is read.
 */
export function handwritingReaderOn(flag: string | undefined = import.meta.env.VITE_HANDWRITING_READER): boolean {
  return flag === "1";
}

// A literal comparison so the build can drop the reader code when the flag is off.
export const HANDWRITING_READER_ON: boolean = import.meta.env.VITE_HANDWRITING_READER === "1";
