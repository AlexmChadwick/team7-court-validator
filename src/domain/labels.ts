import type {
  ActType,
  Ground,
  KnowledgeBasis,
  Presence,
  Relationship,
  ReliefId,
  YesNoUnsure,
} from "./types";

export const GROUND_OPTIONS: { id: Ground; label: string; detail: string }[] = [
  {
    id: "domestic",
    label: "Domestic or family violence",
    detail: "Harm, a threat, fear of harm, a forced sexual act, or cruelty to an animal by a family or household member.",
  },
  {
    id: "sex-offense",
    label: "A sex offense",
    detail: "You do not need a criminal charge to check this. Use your own words later for what happened.",
  },
  {
    id: "stalking",
    label: "Stalking",
    detail: "A course of conduct. The instructions say that means two or more incidents.",
  },
  {
    id: "harassment",
    label: "Repeated acts of harassment",
    detail: "Contact that happened more than once. An immediate order is not available for this ground alone.",
  },
];

export const RELATIONSHIP_OPTIONS: { id: Relationship; label: string; detail?: boolean }[] = [
  { id: "spouse", label: "The respondent is my spouse" },
  { id: "former-spouse", label: "The respondent used to be my spouse" },
  { id: "resided-intimate", label: "We lived together in an intimate relationship" },
  { id: "child-in-common", label: "We have a child in common" },
  { id: "dating", label: "We are dating, or we have dated" },
  { id: "sexual", label: "We are, or have been, in a sexual relationship" },
  { id: "blood-adoption", label: "We are related by blood or adoption", detail: true },
  { id: "marriage", label: "We are, or used to be, related by marriage", detail: true },
  { id: "guardian", label: "The respondent is, or used to be, my guardian" },
  { id: "ward", label: "The respondent is, or used to be, my ward" },
  { id: "custodian", label: "The respondent is, or used to be, my custodian" },
  { id: "foster", label: "The respondent is, or used to be, my foster parent" },
  { id: "minor-child-of", label: "I am a minor child of a person in one of these relationships" },
  { id: "adopted-child", label: "I have adopted the respondent’s child" },
  { id: "not-family", label: "None of these. The respondent is not a family or household member" },
];

export const ACT_OPTIONS: { id: ActType; label: string }[] = [
  { id: "attempted-harm", label: "Attempted to cause physical harm to me" },
  { id: "threatened-harm", label: "Threatened to cause physical harm to me" },
  { id: "caused-harm", label: "Did cause physical harm to me" },
  { id: "fear-of-harm", label: "Placed me in fear of physical harm" },
  { id: "forced-sex", label: "Caused me to engage in sexual activity by force, threat, or duress" },
  { id: "stalking", label: "Committed stalking against me" },
  { id: "sex-offense", label: "Committed a sex offense against me" },
  {
    id: "animal-cruelty",
    label: "Hurt or killed an animal to threaten or frighten a family or household member",
  },
  { id: "repeated-harassment", label: "Committed repeated acts of harassment against me" },
];

export const RELIEF_GROUPS: {
  id: string;
  title: string;
  note: string;
  items: { id: ReliefId; label: string }[];
}[] = [
  {
    id: "sooner",
    title: "Orders a judge may consider right away",
    note: "The form says a judge may grant these without a hearing, unless harassment is the only ground. Even then, a hearing may still be set.",
    items: [
      { id: "no-violence-me", label: "Order the respondent not to commit or threaten violence, stalking, or a sex offense against me" },
      { id: "no-violence-family", label: "Order the same protection for other family or household members" },
      { id: "no-tracking", label: "Order the respondent not to use a tracking device on me or my household" },
      { id: "no-contact", label: "Order the respondent not to harass, annoy, call, or contact me" },
      { id: "stay-away-me", label: "Order the respondent to stay away from my home, school, work, or another place" },
      { id: "stay-away-family", label: "Order the respondent to stay away from places my household goes" },
      { id: "indefinite", label: "Ask for an order that does not expire, because of a lifetime sex or violent offender conviction" },
    ],
  },
  {
    id: "prompt",
    title: "Orders that still need a hearing within 30 days",
    note: "The form says a judge may grant these right away, and must still hold a hearing within 30 days.",
    items: [
      { id: "evict", label: "Order the respondent to leave my home" },
      { id: "possession-home", label: "Give me possession of a home" },
      { id: "possession-vehicle", label: "Give me possession of a car or other vehicle" },
      { id: "possession-items", label: "Give me other necessary personal items" },
      { id: "protect-animal", label: "Order the respondent not to hurt or take an animal" },
      { id: "exclusive-animal", label: "Give me care and custody of an animal" },
      { id: "other-safety", label: "Ask for other relief needed for safety" },
    ],
  },
  {
    id: "hearing",
    title: "Orders only after a hearing",
    note: "The form says a judge can grant these only after notice and a hearing within 30 days.",
    items: [
      { id: "parenting-arrangements", label: "Set parenting-time arrangements" },
      { id: "parenting-supervised", label: "Require supervised parenting time" },
      { id: "parenting-deny", label: "Deny parenting time" },
      { id: "attorney-fees", label: "Order payment of attorney fees" },
      { id: "rent", label: "Order payment of rent" },
      { id: "mortgage", label: "Order payment of a mortgage" },
      { id: "child-support", label: "Order child support" },
      { id: "maintenance", label: "Order support or maintenance for me" },
      { id: "reimburse", label: "Order repayment of expenses" },
      { id: "other-costs", label: "Order other costs of bringing the case" },
      { id: "no-firearms", label: "Order the respondent not to have a firearm, ammunition, or deadly weapon" },
      { id: "surrender-weapons", label: "Order those weapons turned in to law enforcement" },
      { id: "phone-number", label: "Transfer a phone number to me" },
    ],
  },
];

export const RELIEF_LABELS: Record<ReliefId, string> = Object.fromEntries(
  RELIEF_GROUPS.flatMap((group) => group.items.map((item) => [item.id, item.label])),
) as Record<ReliefId, string>;

export function relationshipLabel(id: Relationship): string {
  if (!id) return "Not answered";
  return RELATIONSHIP_OPTIONS.find((option) => option.id === id)?.label ?? id;
}

export function groundLabel(id: Ground): string {
  return GROUND_OPTIONS.find((option) => option.id === id)?.label ?? id;
}

export function actLabel(id: ActType): string {
  return ACT_OPTIONS.find((option) => option.id === id)?.label ?? id;
}

export function presenceLabel(presence: Presence): string {
  switch (presence) {
    case "i-was-there":
      return "I was there";
    case "someone-else":
      return "Someone else saw it or told me";
    case "unsure":
      return "Not sure";
    case "":
      return "Not answered";
    default: {
      const neverPresence: never = presence;
      return neverPresence;
    }
  }
}

export function knowledgeLabel(knowledge: KnowledgeBasis): string {
  switch (knowledge) {
    case "personal":
      return "My own personal knowledge";
    case "information-belief":
      return "Someone else informed me, and I believe it";
    case "both":
      return "Some of both";
    case "":
      return "Not answered";
    default: {
      const neverKnowledge: never = knowledge;
      return neverKnowledge;
    }
  }
}

export function yesNoLabel(value: YesNoUnsure): string {
  switch (value) {
    case "yes":
      return "Yes";
    case "no":
      return "No";
    case "unsure":
      return "Not sure";
    case "":
      return "Not answered";
    default: {
      const neverValue: never = value;
      return neverValue;
    }
  }
}

export function severityLabel(severity: "likely-denial" | "worth-checking" | "info"): string {
  switch (severity) {
    case "likely-denial":
      return "Likely problem";
    case "worth-checking":
      return "Worth a look";
    case "info":
      return "Good to know";
    default: {
      const neverSeverity: never = severity;
      return neverSeverity;
    }
  }
}

/** One line on what each color means. The legend, the tiles and the cards all read this, so they cannot drift. */
export function severityMeaning(severity: "likely-denial" | "worth-checking" | "info"): string {
  switch (severity) {
    case "likely-denial":
      return "This matches a reason the court’s instructions list for denying a petition. Fix these before you file.";
    case "worth-checking":
      return "Not a problem with your form as written. This is a spot the court may ask about. Read it. If it already fits your petition, change nothing.";
    case "info":
      return "A reminder about the process. Nothing to fix.";
    default: {
      const neverSeverity: never = severity;
      return neverSeverity;
    }
  }
}

/** The shorter wording used in the visible legend. */
export function severityLegendLine(severity: "likely-denial" | "worth-checking" | "info"): string {
  return severity === "worth-checking"
    ? "Not a problem with your form as written. A spot the court may ask about. If it already fits, change nothing."
    : severityMeaning(severity);
}
