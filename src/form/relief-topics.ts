import type { ReliefId } from "../domain/types";
import type { FormExtras } from "./answers";

/**
 * Paragraph 9 of PO-0100 lists 27 requests. Most people need only a few, so the fill-out flow first asks which
 * topics apply ("We have children together") and offers only the requests under those topics, plus the safety
 * requests everyone can ask for. The PDF still prints every line in the form's own order.
 */

export type ReliefTopicId = "home" | "children" | "animals" | "weapons" | "things" | "money" | "phone";

export interface ReliefTopic {
  id: ReliefTopicId;
  /** As the person would say it. */
  label: string;
  relief: readonly ReliefId[];
}

export const RELIEF_TOPICS: readonly ReliefTopic[] = [
  { id: "home", label: "We live together, or used to", relief: ["evict", "possession-home", "rent", "mortgage"] },
  {
    id: "children",
    label: "We have children together",
    relief: ["parenting-arrangements", "parenting-supervised", "parenting-deny", "child-support"],
  },
  { id: "animals", label: "There are pets or animals involved", relief: ["protect-animal", "exclusive-animal"] },
  { id: "weapons", label: "They have guns or other weapons", relief: ["no-firearms", "surrender-weapons"] },
  { id: "things", label: "They have my car or my things", relief: ["possession-vehicle", "possession-items"] },
  { id: "money", label: "I’ve had costs because of them", relief: ["reimburse", "attorney-fees", "maintenance", "other-costs"] },
  { id: "phone", label: "We share a phone plan", relief: ["phone-number"] },
];

/** Safety requests offered to everyone, without a topic question first. */
export const ALWAYS_OFFERED: readonly ReliefId[] = [
  "no-violence-me",
  "no-violence-family",
  "no-tracking",
  "no-contact",
  "stay-away-me",
  "stay-away-family",
  "other-safety",
];

/**
 * An order that does not expire is only for a respondent with a lifetime sex or violent offender conviction,
 * which the person answers about when they say how they know the respondent.
 */
const INDEFINITE: ReliefId = "indefinite";

const TOPIC_OF = new Map<ReliefId, ReliefTopicId>(RELIEF_TOPICS.flatMap((topic) => topic.relief.map((id) => [id, topic.id] as const)));

export function topicOfRelief(id: ReliefId): ReliefTopicId | undefined {
  return TOPIC_OF.get(id);
}

/** Every request the flow offers, given the person's answers so far, in paragraph 9's order. */
export function offeredRelief(extras: Pick<FormExtras, "reliefTopics" | "lifetimeOffense">): ReliefId[] {
  const topics = new Set(extras.reliefTopics);
  const offered = new Set<ReliefId>(ALWAYS_OFFERED);
  for (const topic of RELIEF_TOPICS) if (topics.has(topic.id)) topic.relief.forEach((id) => offered.add(id));
  if (extras.lifetimeOffense) offered.add(INDEFINITE);
  return PARAGRAPH_9_ORDER.filter((id) => offered.has(id));
}

/**
 * Topics already implied by requests the person has, for answers that came from a sample or an older session, so
 * nothing they asked for disappears from view.
 */
export function topicsFromRelief(relief: readonly ReliefId[]): ReliefTopicId[] {
  const found = new Set<ReliefTopicId>();
  for (const id of relief) {
    const topic = TOPIC_OF.get(id);
    if (topic) found.add(topic);
  }
  return RELIEF_TOPICS.map((topic) => topic.id).filter((id) => found.has(id));
}

/**
 * Requests that are still offered. A request under a topic the person turned off is dropped, so the PDF never
 * prints a request they can no longer see.
 */
export function keepOfferedRelief(relief: readonly ReliefId[], extras: Pick<FormExtras, "reliefTopics" | "lifetimeOffense">): ReliefId[] {
  const offered = new Set(offeredRelief(extras));
  return relief.filter((id) => offered.has(id));
}

/** Paragraph 9's own order, so lists here match the printed form. */
export const PARAGRAPH_9_ORDER: readonly ReliefId[] = [
  "no-violence-me",
  "no-violence-family",
  "no-tracking",
  "no-contact",
  "stay-away-me",
  "stay-away-family",
  "indefinite",
  "evict",
  "possession-home",
  "possession-vehicle",
  "possession-items",
  "protect-animal",
  "exclusive-animal",
  "other-safety",
  "parenting-arrangements",
  "parenting-supervised",
  "parenting-deny",
  "attorney-fees",
  "rent",
  "mortgage",
  "child-support",
  "maintenance",
  "reimburse",
  "other-costs",
  "no-firearms",
  "surrender-weapons",
  "phone-number",
];
