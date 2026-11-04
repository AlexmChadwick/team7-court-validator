import type { Petition } from "../domain/types";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Cover first and last names the model can miss inside a label such as "Dana's practice petition". */
export function maskKnownNames(text: string, names: readonly string[]): string {
  const tokens = [
    ...new Map(
      names
        .flatMap((name) => name.split(/[^\p{L}]+/u))
        .filter((part) => part.length > 2)
        .map((part) => [part.toLowerCase(), part]),
    ).values(),
  ].sort((a, b) => b.length - a.length);
  return tokens.reduce((current, part) => {
    const flexible = Array.from(part).map(escapeRegExp).join("\\s*");
    const pattern = new RegExp(`\\b${flexible}\\b`, "giu");
    return current.replace(pattern, "[REDACTED]");
  }, text);
}

const NAME_STOP = new Set([
  "County",
  "Court",
  "State",
  "Indiana",
  "Petitioner",
  "Respondent",
  "Superior",
  "Circuit",
  "Juvenile",
  "Protection",
  "Order",
  "Address",
  "Confidential",
  "Attorney",
  "General",
  "Office",
  "Form",
  "Hearing",
  "Public",
  "Incident",
  "Description",
  "Place",
  "Date",
  "Time",
  "None",
  "The",
  "And",
  "For",
  "With",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
]);

/** Extra pass for names and street names that survive the on-device model. */
export function scrubLeftovers(text: string): string {
  const street =
    /\b(?:\d+\s+)?(?!Superior\b|Supreme\b|Circuit\b|Juvenile\b|The\b)[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\s+(?:Avenue|Street|Road|Drive|Lane|Boulevard|Court|Place|Way|Circle|Trail|Parkway)\b/g;
  const withoutFragment = text.replace(/\(\s*\[REDACTED\]\s*,?/g, "[REDACTED]");
  const withoutStreets = withoutFragment.replace(street, "[REDACTED]");
  return withoutStreets.replace(/\b([A-Z][a-z]{1,})\s+([A-Z][a-z]{1,})\b/g, (full, first: string, last: string) => {
    if (NAME_STOP.has(first) || NAME_STOP.has(last)) return full;
    return "[REDACTED]";
  });
}

export function petitionNarrative(petition: Petition): string {
  const lines = [
    petition.practiceLabel,
    `Petitioner: ${petition.petitionerName}`,
    `Respondent: ${petition.respondentName}`,
    `Respondent age: ${petition.respondentAge}`,
    `Relationship detail: ${petition.relationshipDetail}`,
    `County: ${petition.county}`,
    `Other case: ${petition.otherCaseNote}`,
  ];
  petition.incidents.forEach((incident, index) => {
    const n = index + 1;
    lines.push(
      `Incident ${n} date: ${incident.date}`,
      `Incident ${n} time: ${incident.timeOfDay}`,
      `Incident ${n} place: ${incident.place}`,
      `Incident ${n}: ${incident.description}`,
      `Incident ${n} people: ${incident.peoplePresent}`,
    );
  });
  return lines
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.endsWith(":"))
    .join("\n");
}
