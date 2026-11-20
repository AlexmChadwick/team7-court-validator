import { ZodError } from "zod";
import {
  AnimalSchema,
  ExpenseSchema,
  FormDetailsSchema,
  FormExtrasSchema,
  IncidentSchema,
  OtherCaseSchema,
  PetitionSchema,
  PhoneSchema,
} from "./schemas";

/** An error whose message is fixed text, safe to show to the caller and to write to a log. */
export class SafeToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SafeToolError";
  }
}

export const GENERIC_FAILURE = "The check could not be completed. Nothing was stored.";

const KNOWN_KEYS = new Set<string>([
  "answers",
  "petition",
  "extras",
  "detail",
  "ruleId",
  "severity",
  "county",
  "category",
  "query",
  ...Object.keys(PetitionSchema.shape),
  ...Object.keys(IncidentSchema.shape),
  ...Object.keys(FormExtrasSchema.shape),
  ...Object.keys(AnimalSchema.shape),
  ...Object.keys(OtherCaseSchema.shape),
  ...Object.keys(PhoneSchema.shape),
  ...Object.keys(ExpenseSchema.shape),
  ...Object.keys(FormDetailsSchema.unwrap().shape),
]);

function segment(part: PropertyKey): string {
  if (typeof part === "number") return `[${part}]`;
  return typeof part === "string" && KNOWN_KEYS.has(part) ? part : "?";
}

function pathOf(path: Array<PropertyKey>): string {
  return path.reduce<string>((out, part) => {
    const text = segment(part);
    return text.startsWith("[") || out === "" ? out + text : `${out}.${text}`;
  }, "") || "(input)";
}

/** Names the fields that failed and why, never the values or unknown key names the caller sent. */
export function describeZodError(err: ZodError): string {
  const issues = err.issues.slice(0, 10).map((issue) => `${pathOf(issue.path)} (${issue.code})`);
  return `Invalid input: ${issues.join(", ")}. Check the field names and allowed values against the check_petition description.`;
}

/** Turns anything thrown during a tool call into a message that cannot contain caller input. */
export function toSafeError(err: unknown): SafeToolError {
  if (err instanceof SafeToolError) return err;
  if (err instanceof ZodError) return new SafeToolError(describeZodError(err));
  return new SafeToolError(GENERIC_FAILURE);
}
