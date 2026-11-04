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
  ["lowercase own name", "my name is jane doe and he is my ex", "jane"],
  ["third-party name", "A man named Bo Placeholder was there.", "Placeholder"],
  ["labeled name, other person", "Her name is Ana Lopez, she lives next door.", "Lopez"],
  ["plain email", "Write to Jane.Doe@Example.com today", "Doe"],
  ["numbered street", "He waited at 40 W 5th St. for an hour.", "5th"],
  ["all-caps street", "I live at 123 MAPLE STREET now.", "MAPLE"],
  ["lowercase street", "he parked at 1234 maple st again", "maple"],
] as const;

// Realistic incident sentences. The AI review needs every word of these, so none may change.
const NARRATIVE = [
  "He called the police and they came at 9.",
  "A man named my sister as a witness.",
  "He called me 40 times that night.",
  "At 3 he drove me to the court and waited outside.",
  "Around 10 we walked down the street to my mom's house.",
  "He followed me 2 blocks down the road and grabbed my arm.",
  "at 10 he left court and drove home",
  "In case he comes back, my neighbor saw everything.",
  "The case was dismissed last year but he kept calling.",
  "Her name is on the lease, and she saw him break the door.",
  "His name is not something I want to say here.",
  "my name is mentioned in the report",
  "He was @ home. Then he left.",
  "He called Mom and told her I was lying.",
  "he was called back to work 2 times on the drive home",
  "my coworker named the street where he waited for me",
  "On May 3 Marion County Court issued an order.",
  "He texted me 15 times between 10 and 11 pm on 3/14/2024.",
  "My daughter, age 7, saw him throw the phone at 11 pm on March 3.",
  "Incident 1 place: Walmart on Main Street",
  "Incident 1 date: 2024-03-14",
] as const;

describe("personal-detail backstop", () => {
  it.each(CASES)("redacts %s", (_label, input, leakedValue) => {
    const output = scrubPersonalDetails(input);
    expect(output).toContain("[REDACTED]");
    expect(output).not.toContain(leakedValue);
    expect(containsPersonalDetails(input)).toBe(true);
  });

  it.each(NARRATIVE)("leaves narrative alone: %s", (sentence) => {
    expect(scrubPersonalDetails(sentence)).toBe(sentence);
    expect(containsPersonalDetails(sentence)).toBe(false);
  });

  it("keeps the narrative around a redacted detail", () => {
    const output = scrubPersonalDetails("On 3/14 he called the police from 123 Maple Street and my son saw it.");
    expect(output).toBe("On 3/14 he called the police from [REDACTED] and my son saw it.");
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
