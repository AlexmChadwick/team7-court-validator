import type { ReadField } from "./fields";

export interface ImportReport {
  fileName: string;
  readings: ReadField[];
  missing: string[];
  warnings: string[];
  method: "form-field" | "text" | "ocr" | "mixed";
  recognized: boolean;
  readCount: number;
}
