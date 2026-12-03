/** The guided form, one topic per step. People and what happened come first; court and county come after (Indiana reviewer feedback, Dec 3, 2026). */
export const FORM_STEPS = [
  { id: "people", short: "Names", title: "You and the respondent", sections: ["People"] },
  { id: "grounds", short: "Why", title: "Why are you asking for protection?", sections: [] },
  { id: "relationship", short: "Relationship", title: "How do you know the respondent?", sections: ["Relationship"] },
  { id: "cases", short: "Other cases", title: "Other court cases and school", sections: [] },
  { id: "address", short: "Address", title: "Your public mailing address", sections: [] },
  { id: "acts", short: "What they did", title: "What has the respondent done?", sections: ["Grounds"] },
  { id: "incidents", short: "What happened", title: "What happened?", sections: ["Incidents"] },
  { id: "court", short: "Court", title: "Which county's court will get it?", sections: ["County"] },
  { id: "safety", short: "Safety orders", title: "Orders to keep you safe", sections: ["Relief"] },
  { id: "home", short: "Home and things", title: "Your home, things, and animals", sections: [] },
  { id: "hearing", short: "After a hearing", title: "Children, money, weapons, and phones", sections: [] },
  { id: "sign", short: "Sign", title: "Swear to the facts", sections: ["Knowledge"] },
  { id: "check", short: "Review", title: "Review your answers", sections: [] },
  { id: "download", short: "Download", title: "Download your PO-0100", sections: ["Filing"] },
] as const;

export type FormStepId = (typeof FORM_STEPS)[number]["id"];

const RELIEF_STEPS: readonly FormStepId[] = ["safety", "home", "hearing"];

/** Rules whose finding belongs on a step other than the one its form section points to. */
export const RULE_STEPS: Partial<Record<string, readonly FormStepId[]>> = {
  "no-ground": ["grounds"],
  "paragraph1-unchecked": ["grounds"],
  "harassment-no-ex-parte": ["grounds"],
  "acts-unchecked": ["acts"],
  "facts-dictate": ["acts"],
  "public-address": ["address"],
  "public-address-skipped": ["address"],
  "related-case-missing": ["cases"],
  "related-case-listed": ["cases"],
  "school-notice": ["cases"],
  "too-many-protected": ["safety"],
  "secondhand-no-affidavit": ["incidents"],
  "secondhand-unsure": ["incidents"],
  "witness-must-attend": ["incidents"],
  "form-not-recognized": ["court"],
  "field-not-read": ["court"],
  "sign-and-date": ["sign"],
  "name-mismatch": ["sign"],
  "prompt-hearing-relief": ["home"],
  "hearing-only-relief": ["hearing"],
  "relief-children-mismatch": ["hearing"],
  "relief-detail-blank": RELIEF_STEPS,
  "relief-detail-unchecked": RELIEF_STEPS,
  "court-name-overflow": ["court"],
  "county-overflow": ["court"],
  "petitioner-name-overflow": ["people"],
  "respondent-name-overflow": ["people"],
  "sign-name-overflow": ["sign"],
  "offense-overflow": ["relationship"],
  "amount-overflow": ["hearing"],
  "incident-date-overflow": ["incidents"],
  "incident-time-overflow": ["incidents"],
  "unprinted-characters-relationship": ["relationship"],
  "unprinted-characters-court": ["court"],
  "unprinted-characters-people": ["people"],
  "unprinted-characters-cases": ["cases"],
  "unprinted-characters-address": ["address"],
  "unprinted-characters-incidents": ["incidents"],
  "unprinted-characters-safety": ["safety"],
  "unprinted-characters-home": ["home"],
  "unprinted-characters-hearing": ["hearing"],
  "unprinted-characters-sign": ["sign"],
};

const INCIDENT_WHAT = new Set(["vague-acts", "thin-acts", "acts-not-described", "secondhand-no-affidavit", "secondhand-unsure", "duplicate-incident"]);
const INCIDENT_DATE = new Set(["vague-time", "partial-date", "invalid-date", "same-day-incidents", "old-incidents", "future-date", "incident-date-overflow"]);
const INCIDENT_PLACE = new Set(["vague-place", "thin-place"]);
const INCIDENT_PEOPLE = new Set(["witness-must-attend", "witnesses-blank"]);

/** The question for each one-line form field that several findings share a rule for, by field name. */
const SHARED_OVERFLOW_QUESTION: Readonly<Record<string, string>> = {
  OffenseCauseNumber: "offense-cause",
  OffenseCourt: "offense-court",
  OffenseState: "offense-state",
  OffenseConvictionDate: "offense-date",
  ReimburseMedicalAmount: "expense-medical",
  ReimburseCounselingAmount: "expense-counseling",
  ReimburseShelterAmount: "expense-shelter",
  ReimburseRepairAmount: "expense-repair",
  OtherCostsAmount: "other-costs-amount",
};

/** Findings about one question that has a fixed id. */
const RULE_FIELDS: Readonly<Record<string, string>> = {
  "court-county": "court-name",
  "court-name-overflow": "court-name",
  "unprinted-characters-court": "court-name",
  "name-the-county": "county",
  "county-overflow": "county",
  "venue-not-met": "county",
  "petitioner-name-overflow": "petitioner-name",
  "respondent-name-overflow": "respondent-name",
  "respondent-name-missing": "respondent-name",
  "petitioner-name-missing": "petitioner-name",
  "correct-legal-name": "respondent-name",
  "unprinted-characters-people": "petitioner-name",
  "age-missing": "respondent-age",
  "age-unclear": "respondent-age",
  "respondent-age-overflow": "respondent-age",
  "public-address": "public-address",
  "public-address-skipped": "public-address",
  "unprinted-characters-address": "public-address",
  "school-notice": "school-name",
  "sign-and-date": "sign-name",
  "name-mismatch": "sign-name",
  "sign-name-overflow": "sign-name",
  "unprinted-characters-sign": "sign-name",
  "party-names-same": "respondent-name",
  "juvenile-respondent": "respondent-age",
  "no-ground": "grounds-group",
  "paragraph1-unchecked": "grounds-group",
  "acts-unchecked": "acts-group",
  "related-case-missing": "other-case-group",
};

/** The steps where a finding is shown while the person is on them. */
export function stepsForFinding(ruleId: string, formSection: string): readonly FormStepId[] {
  const direct = RULE_STEPS[ruleId];
  if (direct) return direct;
  const step = FORM_STEPS.find((item) => (item.sections as readonly string[]).includes(formSection));
  return step ? [step.id] : [];
}

/** The id of the question a finding is about, when it is about one question. */
export function fieldForFinding(flag: { ruleId: string; id: string }): string | undefined {
  const { ruleId, id } = flag;
  const suffix = id.includes(":") ? id.slice(id.indexOf(":") + 1) : "";
  if (suffix) {
    if (INCIDENT_WHAT.has(ruleId)) return `${suffix}-what`;
    if (INCIDENT_DATE.has(ruleId)) return `${suffix}-date`;
    if (ruleId === "incident-time-overflow" || ruleId === "clock-time") return `${suffix}-time`;
    if (INCIDENT_PLACE.has(ruleId)) return `${suffix}-place`;
    if (INCIDENT_PEOPLE.has(ruleId)) return `${suffix}-people`;
  }
  if (suffix && (ruleId === "offense-overflow" || ruleId === "amount-overflow")) return SHARED_OVERFLOW_QUESTION[suffix];
  return RULE_FIELDS[ruleId];
}
