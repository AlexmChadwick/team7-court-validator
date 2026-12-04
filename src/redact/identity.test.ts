import { describe, expect, it } from "vitest";
import { clarityRequestBody } from "../clarity/review";
import { hasIdentityDetails, redactIdentityAll } from "./identity";
import { containsPersonalDetails } from "./personal-details";

// Moved from the removed chat client's tests. The AI review sends the same redacted text, so these cases
// now check the review request: lowercase names and written dates of birth must never leave the browser.
describe("identity details typed in lowercase", () => {
  const cases: [string, string[]][] = [
    ["Respondent: john smith He hit me.", ["john", "smith"]],
    ["I am called jane doe.", ["jane", "doe"]],
    ["My date of birth is January 2, 1990.", ["January 2", "1990"]],
    ["respondent name: JOHN SMITH", ["JOHN", "SMITH"]],
    ["my dob is jan 2 1990", ["jan 2", "1990"]],
    ["I was born on 2 January 1990", ["2 January", "1990"]],
    ["Respondent \u2014 john smith hit me", ["john", "smith"]],
    ["Respondent\njohn smith hit me", ["john", "smith"]],
    ["witness #2: jane doe saw it", ["jane", "doe"]],
    ["Petitioner (name): ana lopez", ["ana", "lopez"]],
    ["I identify myself as jane doe", ["jane", "doe"]],
    ["You can call me jane doe", ["jane", "doe"]],
    ["date-of-birth: January 2, 1990", ["January 2", "1990"]],
    ["Incident 1: Respondent\njohn smith hit me", ["john", "smith"]],
    ["Respondent #: jo bo", ["jo", "bo"]],
    ["name - jane doe", ["jane", "doe"]],
    // verify13 probes that reached the stubbed model call before (same cases as test_identity_redaction.py)
    ["RESPONDENT ... jo bo", ["jo", "bo"]],
    ["Respondent (full name): jo bo", ["jo", "bo"]],
    ['respondent = "jo bo"', ["jo", "bo"]],
    ["respondent: 'jo'", ["jo"]],
    ["respondent: [jo bo]", ["jo", "bo"]],
    ["respondent;jo bo", ["jo", "bo"]],
    ["Petitioner\n\nana lopez\nHe hit me.", ["ana", "lopez"]],
    ["Your name is jo bo, right?", ["jo", "bo"]],
    ["Call me jo. He hit me.", ["jo"]],
    ["Incident 1: Call me jo.", ["jo"]],
    ["everyone calls me jj", ["jj"]],
    ["date of birth -- 3/4/1987", ["3/4/1987"]],
    ["my birthday's march 4th 1987", ["march 4th", "1987"]],
    ["fecha de nacimiento: 4 de marzo de 1987", ["marzo", "1987"]],
    ["nací el 4 de marzo de 1987", ["marzo", "1987"]],
  ];

  it("are recognized", () => {
    for (const [text] of cases) expect(hasIdentityDetails(text) || containsPersonalDetails(text), text).toBe(true);
  });

  it("never leave the browser in the AI review request", () => {
    for (const [text, leaks] of cases) {
      const body = JSON.stringify(clarityRequestBody(`Incident 1: ${text}`));
      for (const leak of leaks) expect(body.toLowerCase(), text).not.toContain(leak.toLowerCase());
    }
  });

  it("keeps ordinary narrative sendable", () => {
    for (const text of [
      "Her name is on the lease, and she saw him break the door.",
      "The respondent is my ex",
      "I am scared of him",
      "My son was born in Marion County",
      "What is a protection order?",
      "The child support case is open.",
      "witness statement attached",
      "My child-care provider saw it.",
      "He kept up the name-calling",
      "I go by bus to work.",
      "You can call me anytime",
      "I told the respondent\ndrove off",
      "I have one child; she is 4.",
      "The respondent... he hit me again.",
      "child | minor | adult",
      "Respondent\n\nOn March 3 he hit me.",
      "Call me back please.",
      "He would call me names.",
      "Your name is required on the form.",
      "Mayo Clinic visit on May 3",
    ]) {
      expect(hasIdentityDetails(text) || containsPersonalDetails(text), text).toBe(false);
      expect(clarityRequestBody(text).text).toBe(text);
    }
  });
  // A backtracking pattern froze the tab on "birth" followed by a run of spaces (8e6816e).
  it("stay fast on long pasted text", () => {
    for (const text of [
      "birth" + " ".repeat(50000) + "x",
      "date of" + " -".repeat(25000),
      "dob" + " ".repeat(50000),
      "my name" + " ".repeat(50000),
      "respondent" + "\n".repeat(50000),
      "respondent john ".repeat(3000) + "hit me",
    ]) {
      const start = performance.now();
      redactIdentityAll([text, text]);
      expect(performance.now() - start, text.slice(0, 12)).toBeLessThan(1000);
    }
  });
});
