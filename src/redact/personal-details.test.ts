import { describe, expect, it } from "vitest";
import { requestBody } from "../chat/chat";
import { clarityRequestBody } from "../clarity/review";
import { maskKnownNames, scrubLeftovers } from "./narrative";
import { containsPersonalDetails, scrubPersonalDetails } from "./personal-details";

const CASES = [
  ["email", "jane . doe @ example . com", "jane"],
  ["phone", "( 3 1 7 ) 5 5 5 - 0 1 9 9", "317"],
  ["phone over lines", "317 555\n0199", "555"],
  ["SSN with OCR spaces", "1 2 3 - 4 5 - 6 7 8 9", "123"],
  ["case number", "49 D 01 - 2401 - PO - 000123", "2401"],
  ["labeled noisy case", "Case No.: 49D01 / 2401 / PO / 000123", "49D01"],
  ["DOB", "D. O. B.  :  03 / 14 / 1991", "1991"],
  ["written DOB", "born March 14, 1991", "1991"],
  ["street over lines", "123 North\nMaple Street", "Maple"],
  ["PO box", "P. O. Box 418", "418"],
  ["labeled name", "My full name is Jane Q Public", "Jane"],
] as const;

describe("personal-detail backstop", () => {
  it.each(CASES)("redacts %s", (_label, input, leakedValue) => {
    const output = scrubPersonalDetails(input);
    expect(output).toContain("[REDACTED]");
    expect(output).not.toContain(leakedValue);
    expect(containsPersonalDetails(input)).toBe(true);
  });

  it("masks known names despite OCR spaces and line breaks", () => {
    const output = maskKnownNames("D a n a met Morales\nat court", ["Dana Morales"]);
    expect(output).not.toMatch(/D a n a|Morales/);
    expect(scrubLeftovers("Ari Example met\nBo Placeholder")).not.toMatch(/Ari Example|Bo Placeholder/);
  });

  it.each(CASES)("keeps %s out of the AI review endpoint", (_label, input, leakedValue) => {
    const body = clarityRequestBody(`Incident: ${input}`);
    expect(body.text).not.toContain(leakedValue);
    expect(body.text).toContain("[REDACTED]");
  });

  it.each(CASES)("keeps %s out of the chat endpoint", (_label, input, leakedValue) => {
    const body = requestBody([{ role: "user", content: `Question: ${input}` }]);
    expect(body.messages[0]?.content).not.toContain(leakedValue);
    expect(body.messages[0]?.content).toContain("[REDACTED]");
  });
});
