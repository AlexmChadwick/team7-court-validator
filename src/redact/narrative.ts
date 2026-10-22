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
    const pattern = new RegExp(`\\b${escapeRegExp(part)}\\b`, "gi");
    return current.replace(pattern, "[REDACTED]");
  }, text);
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
