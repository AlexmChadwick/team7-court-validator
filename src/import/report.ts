import type { ReadField } from "./fields";

export interface ImportReport {
  fileName: string;
  readings: ReadField[];
  missing: string[];
  warnings: string[];
  method: "form-field" | "text" | "ocr" | "ai" | "mixed";
  recognized: boolean;
  readCount: number;
}
