/** The guided form, one topic per step, in the order of the paper form where it can be. */
export const FORM_STEPS = [
  { id: "court", short: "Court", title: "Where will you file?", sections: ["County"] },
  { id: "people", short: "Names", title: "You and the respondent", sections: ["People"] },
  { id: "grounds", short: "Why", title: "Why are you asking for protection?", sections: [] },
  { id: "relationship", short: "Relationship", title: "How do you know the respondent?", sections: ["Relationship"] },
  { id: "cases", short: "Other cases", title: "Other court cases and school", sections: [] },
  { id: "address", short: "Address", title: "Your public mailing address", sections: [] },
  { id: "acts", short: "What they did", title: "What has the respondent done?", sections: ["Grounds"] },
  { id: "incidents", short: "What happened", title: "What happened?", sections: ["Incidents"] },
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

/** The steps where a finding is shown while the person is on them. */
export function stepsForFinding(ruleId: string, formSection: string): readonly FormStepId[] {
  const direct = RULE_STEPS[ruleId];
  if (direct) return direct;
  const step = FORM_STEPS.find((item) => (item.sections as readonly string[]).includes(formSection));
  return step ? [step.id] : [];
}
