import type { FormAnswers } from "../../form/answers";
import type { AnswerId, SectionId } from "../../form/placement";
import { RELIEF_TOPICS, type ReliefTopicId } from "../../form/relief-topics";

/**
 * The fill-out flow: one topic per screen, each at its own address under /fill, so Back and Forward move between
 * screens. The list follows the answers: each incident adds three screens, and each topic the person says applies
 * adds one.
 */

export type ScreenKind =
  | "court"
  | "county-reason"
  | "names"
  | "address"
  | "other-cases"
  | "school"
  | "reasons"
  | "acts"
  | "relationship"
  | "offense"
  | "incidents"
  | "incident-when"
  | "incident-what"
  | "incident-who"
  | "knowledge"
  | "safety"
  | "family"
  | "topics"
  | "topic"
  | "sign"
  | "check"
  | "download";

export interface FillScreen {
  /** Unique, and the end of the address: /fill/{key}. */
  key: string;
  kind: ScreenKind;
  section: SectionId;
  /** The answers asked on this screen, so a check can link straight to it. */
  answers: readonly AnswerId[];
  incidentId?: string;
  topic?: ReliefTopicId;
}

export const FILL_BASE = "/fill";

export function screenPath(screen: Pick<FillScreen, "key">): string {
  return `${FILL_BASE}/${screen.key}`;
}

export const SECTIONS: readonly { id: SectionId; label: string }[] = [
  { id: "court", label: "Court and names" },
  { id: "why", label: "Why you’re asking" },
  { id: "how", label: "How you know them" },
  { id: "happened", label: "What happened" },
  { id: "asking", label: "What you’re asking for" },
  { id: "print", label: "Check and print" },
];

export function sectionLabel(id: SectionId): string {
  return SECTIONS.find((section) => section.id === id)?.label ?? "";
}

function screen(key: string, kind: ScreenKind, section: SectionId, answers: AnswerId[] = [], extra: Partial<FillScreen> = {}): FillScreen {
  return { key, kind, section, answers, ...extra };
}

export function buildFlow({ petition, extras }: FormAnswers): FillScreen[] {
  const incidents = petition.incidents.flatMap((incident) => [
    screen(`incident/${incident.id}/when`, "incident-when", "happened", ["incident.date", "incident.time", "incident.place"], { incidentId: incident.id }),
    screen(`incident/${incident.id}/what`, "incident-what", "happened", ["incident.description"], { incidentId: incident.id }),
    screen(`incident/${incident.id}/who`, "incident-who", "happened", ["incident.people"], { incidentId: incident.id }),
  ]);
  const chosen = new Set(extras.reliefTopics);
  const topics = RELIEF_TOPICS.filter((topic) => chosen.has(topic.id)).map((topic) =>
    screen(`topic/${topic.id}`, "topic", "asking", ["reliefDetails"], { topic: topic.id }),
  );
  return [
    screen("court", "court", "court", ["county", "courtName"]),
    screen("county-reason", "county-reason", "court", ["venue"]),
    screen("names", "names", "court", ["petitionerName", "respondentName", "respondentAge"]),
    screen("address", "address", "court", ["publicAddress"]),
    screen("other-cases", "other-cases", "court", ["otherCases"]),
    screen("school", "school", "court", ["school"]),
    screen("reasons", "reasons", "why", ["grounds"]),
    screen("acts", "acts", "why", ["acts"]),
    screen("relationship", "relationship", "how", ["relationship", "relationshipDetail"]),
    screen("offense", "offense", "how", ["offense"]),
    screen("incidents", "incidents", "happened", ["incidents"]),
    ...incidents,
    screen("knowledge", "knowledge", "happened", ["knowledge"]),
    screen("safety", "safety", "asking", ["relief", "reliefDetails"]),
    screen("family", "family", "asking", ["protectedPeople"]),
    screen("topics", "topics", "asking"),
    ...topics,
    screen("sign", "sign", "print", ["signName"]),
    screen("check", "check", "print"),
    screen("download", "download", "print"),
  ];
}

/** The screen that asks an answer, for "Fix this" links. */
export function screenForAnswer(flow: readonly FillScreen[], answer: AnswerId, incidentId?: string): FillScreen | undefined {
  return flow.find((item) => item.answers.includes(answer) && (incidentId === undefined || item.incidentId === incidentId));
}

/** "Court and names, part 2 of 6" or "Incident 1, part 2 of 3". */
export function progressLabel(flow: readonly FillScreen[], current: FillScreen, incidentNumber?: number): string {
  if (current.incidentId && incidentNumber) {
    const parts = flow.filter((item) => item.incidentId === current.incidentId);
    return `Incident ${incidentNumber}, part ${parts.indexOf(current) + 1} of ${parts.length}`;
  }
  const inSection = flow.filter((item) => item.section === current.section && !item.incidentId);
  return `${sectionLabel(current.section)}, part ${inSection.indexOf(current) + 1} of ${inSection.length}`;
}
