import type { Citation } from "./types";

export const PO0102 =
  "PO-0102, Instructions for Petitions for Orders of Protection (Indiana Office of Court Services, rev. 05/25)";
export const PO0100 =
  "PO-0100, Petition for an Order for Protection and Request for a Hearing (Office of Judicial Administration, rev. 07/2026)";
export const PO0104 =
  "PO-0104, Confidential Form (Office of Court Services, rev. 7/19)";
export const DESK =
  "Indiana Protection Order Deskbook (Indiana Office of Court Services)";
export const TUTORIAL =
  "How to Use the Protection Order E-Filing Service Provider (tutorial linked from https://www.in.gov/courts/help/efiling/protection-orders/)";
export const TRANSCRIPT =
  "Oct 9, 2026 InnovateUS session with Allen County Magistrates Taylor Beaty and Brian Cook (session transcript)";
export const IC926 =
  "Indiana Code § 34-26-5-9 (Indiana Civil Protection Order Act)";

export const C = {
  familyDenial: {
    document: PO0102,
    location: "p. 7",
    quote:
      "The parties do not fit the statutory, or legal, definition of “family or household member.”",
  },
  residencyDenial: {
    document: PO0102,
    location: "p. 7",
    quote:
      "The parties do not meet Indiana residency or employment requirements.",
  },
  factsDenial: {
    document: PO0102,
    location: "p. 7",
    quote:
      "The factual allegations do not meet the statutory, or legal, definitions of “domestic or family violence,” “stalking,” or of a “sex offense.”",
  },
  vagueDenial: {
    document: PO0102,
    location: "p. 7",
    quote:
      "The allegations are vague. They lack a clear and understandable description of the time, place, or acts of the incident.",
  },
  affidavitDenial: {
    document: PO0102,
    location: "p. 8",
    quote:
      "If you are relying solely on what another person saw or told you, a failure to have a sworn affidavit from that other person.",
  },
  affidavitAttach: {
    document: PO0102,
    location: "p. 9",
    quote:
      "If you are seeking an Order for Protection based on information given to you by other people (for example, a neighbor who saw the Respondent leave a threatening note in your mailbox, or follow you home one night), and not on the basis of what you personally observed, you must attach to the Petition affidavits by the people who do have personal knowledge of the facts that support the granting of an Order for Protection.",
  },
  affidavitAppear: {
    document: PO0102,
    location: "p. 9",
    quote:
      "Also, those people will have to appear in court in person, as witnesses, to testify for you if there is a hearing set in your case.",
  },
  perjuryAffidavit: {
    document: PO0100,
    location: "p. 8",
    quote:
      "If this Petition is made solely on the basis of Petitioner’s information and belief, Petitioner must attach affidavits by one or more persons who have personal knowledge of the facts stated.",
  },
  stalkingDefine: {
    document: PO0102,
    location: "p. 3",
    quote:
      "The term “course of conduct” means two (2) or more incidents.",
  },
  stalkingDefineFull: {
    document: PO0102,
    location: "p. 3",
    quote:
      "“Stalking” is defined by Ind. Code § 35-45-10-1: “A knowing or intentional course of conduct involving repeated or continuing harassment of another person that would cause a reasonable person to feel terrorized, frightened, intimidated, or threatened and that actually causes the victim to feel terrorized, frightened, intimidated, or threatened.”",
  },
  deskStalkingCount: {
    document: DESK,
    location: "p. 21",
    quote:
      "The term “course of conduct” means 2 or more incidents.",
  },
  deskStalkingAgain: {
    document: DESK,
    location: "p. 43",
    quote:
      "A course of conduct for stalking is defined as two or more incidents under Indiana law.",
  },
  factsDictate: {
    document: DESK,
    location: "p. 43",
    quote:
      "The Court will have to review the Petition to ensure that the facts dictate the decision, rather than the boxes checked, as to whether the Petition falls under stalking or harassment.",
  },
  deskFamily: {
    document: DESK,
    location: "p. 21",
    quote:
      "For purposes of Indiana Code § 34-26-5, domestic and family violence also includes stalking (as defined in Indiana Code § 35-45-10-1) or a sex offense under Indiana Code § 35-42-4, whether or not the stalking or sex offense is committed by a family or household member.",
  },
  deskJurisdiction: {
    document: DESK,
    location: "p. 28",
    quote:
      "Specifically, does the Petition allege domestic or family violence, stalking, a sex offense, sex grooming, or harassment? If so, the Court does have jurisdiction over the parties, regardless of their relationship, and the Court should proceed and consider the Petition as usual.",
  },
  deskNoQualifying: {
    document: DESK,
    location: "p. 28",
    quote:
      "If the Petition does not allege domestic or family violence, stalking, a sex offense, grooming, or harassment (say, for example, the allegations involve one neighbor accusing another of threatening to damage his property, or two friends who got into a fight at a bar), then the Court should show the Petition for an Order for Protection and Request for a Hearing denied due to lack of jurisdiction over the parties and subject matter or set the matter for a hearing.",
  },
  harassmentRepeated: {
    document: DESK,
    location: "p. 44",
    quote:
      "“Repeated” has been defined as “more than once,” and “continuing harassment” includes the non-exclusive list of following or pursuing the victim; communicating with the victim in person, in writing, by telephone, by telegraph, or through electronic means; posting on social media if post is directed to the victim or directly or indirectly refers to the victim.",
  },
  harassmentDefinePo: {
    document: PO0102,
    location: "p. 3",
    quote:
      "“Harassment” is defined by Indiana law (Ind. Code § 34-6-2-51.5) as: “Conduct directed toward a victim that includes but is not limited to repeated or continuing impermissible contact that would cause a reasonable person to suffer emotional distress and that actually causes the victim to suffer emotional distress. Harassment does not include statutorily or constitutionally protected activity, such as lawful picketing pursuant to labor disputes or lawful employer-related activities pursuant to labor disputes.”",
  },
  harassmentDefineDesk: {
    document: DESK,
    location: "p. 44",
    quote:
      "Harassment is defined as conduct directed toward a victim that includes but is not limited to repeated or continuing impermissible contact that would cause a reasonable person to suffer emotional distress and that actually causes the victim to suffer emotional distress. Indiana Code § 35-45-10-2.",
  },
  repeatedActsBox: {
    document: PO0100,
    location: "p. 1",
    quote: "I am or have been a victim of repeated acts of harassment.",
  },
  harassmentExParteDesk: {
    document: DESK,
    location: "p. 29",
    quote:
      "The Court may not issue an Ex Parte Order for Protection if the Petition is based solely on harassment. Indiana Code § 34-26-5-9(b).",
  },
  harassmentExParteStatute: {
    document: IC926,
    location: "§ 9(b)",
    quote:
      "If it appears from a petition for an order for protection or from a petition to modify an order for protection that harassment has occurred, a court: (1) may not, without notice and a hearing, issue an order for protection ex parte or modify an order for protection ex parte; but (2) may, upon notice and after a hearing, whether or not a respondent appears, issue or modify an order for protection. A court must hold a hearing under this subsection not later than thirty (30) days after the petition for an order for protection or the petition to modify an order for protection is filed.",
  },
  harassmentExParteForm: {
    document: PO0100,
    location: "p. 8",
    quote:
      "I understand that if my petition is based on harassment alone, the Court may grant relief ONLY after notice to the Respondent and after a hearing to be held within thirty (30) days.",
  },
  harassmentHearingInstructions: {
    document: PO0102,
    location: "p. 5",
    quote:
      "Petitions based on harassment alone require notice to Respondent and a hearing within thirty (30) days before ANY relief may be granted.",
  },
  exParteMeaning: {
    document: PO0102,
    location: "p. 7",
    quote:
      "The term ex parte means one-sided. A basic principle in our legal system is that all sides to a dispute get to present their case to a judge before the judge makes a decision on the case and issues an order or a ruling.",
  },
  exParteNotAuto: {
    document: PO0102,
    location: "p. 7",
    quote:
      "No. As just explained, ex parte orders are only granted in exceptional circumstances which require an immediate order without giving the other party an opportunity to respond. Court orders are not issued just because a person asks for one.",
  },
  venue: {
    document: DESK,
    location: "p. 23",
    quote:
      "Proper venue is in the county where the Petitioner currently or temporarily resides, where the Respondent resides, or where the domestic or family violence or harassment occurred.",
  },
  noMinimum: {
    document: DESK,
    location: "p. 23",
    quote:
      "There is no minimum duration of residence required to establish residency or venue.",
  },
  noMinimumForm: {
    document: PO0102,
    location: "p. 8",
    quote:
      "Regarding Paragraph 5: there is no minimum residency requirement for filing a Petition.",
  },
  venueBoxes: {
    document: PO0100,
    location: "p. 2",
    quote: "This case is filed in this county because:",
  },
  venuePetitioner: {
    document: PO0100,
    location: "p. 2",
    quote: "I live in this county.",
  },
  venueRespondent: {
    document: PO0100,
    location: "p. 2",
    quote: "the Respondent lives in this county.",
  },
  venueAct: {
    document: PO0100,
    location: "p. 2",
    quote:
      "the incident(s) of domestic or family violence, stalking, sex offense, or harassment happened in this county.",
  },
  continuingJurisdiction: {
    document: DESK,
    location: "p. 23",
    quote:
      "If a court has jurisdiction over an action that relates to the subject matter of the requested civil order for protection under paragraphs B. or C. above, either because of an action pending in that court or in the exercise of the court’s continuing jurisdiction, the petitioner must file the petition for an order for protection in that court.",
  },
  dvDefine: {
    document: PO0102,
    location: "p. 2",
    quote:
      "“Domestic or family violence” means a family or household member committed one or more of the following acts: 1. attempting to cause, threatening to cause, or actually causing physical harm to another family or household member; 2. placing a family or household member in fear of physical harm; 3. causing a family or household member to involuntarily engage in sexual activity by force, threat of force, or duress—in other words, forcing someone to engage in a sexual act against the person’s will; and 4. beating, torturing, mutilating, or killing a vertebrate animal without justification with an intent to threaten, intimidate, coerce, harass or terrorize a family or household member.",
  },
  whoCanFile: {
    document: PO0102,
    location: "p. 2",
    quote:
      "In order to apply for protection under this law, a Petitioner must have been a victim of: Domestic or family violence; Stalking; A sex offense, or Repeated acts of harassment.",
  },
  describeIncidents: {
    document: PO0100,
    location: "p. 3",
    quote:
      "Describe what happened in each of the above incidents including the date(s), place(s) and witnesses to each incident.",
  },
  peoplePresent: {
    document: PO0100,
    location: "p. 3",
    quote:
      "List the names of all of the people who were present during the incident. You must include your own name if you were present.",
  },
  relationshipBlank: {
    document: PO0100,
    location: "p. 1",
    quote:
      "The Respondent and I are related by blood or adoption. The Respondent is my _________________________.",
  },
  correctName: {
    document: PO0102,
    location: "p. 1",
    quote:
      "IMPORTANT NOTICE: In order to file a case, you must have the Respondent’s correct name.",
  },
  publicDoc: {
    document: PO0100,
    location: "p. 1",
    quote:
      "IMPORTANT: This is a public document and a copy of it will be placed in the Court’s file. A copy may also be sent to the Respondent.",
  },
  publicAddress: {
    document: PO0102,
    location: "p. 9",
    quote:
      "If you are not represented by an attorney, fill in your public mailing address in Paragraph 6 of the Petition. This address will NOT be kept secret, so you should use a mailing address that you feel comfortable having public.",
  },
  confidentialForm: {
    document: PO0104,
    location: "p. 2",
    quote:
      "The following information is confidential under Indiana law pursuant to Indiana Code § 5-2-9-7, and it may not be released.",
  },
  confidentialAccess: {
    document: PO0102,
    location: "p. 5",
    quote:
      "The information on this form is confidential according to state law. The only people who will have access to it are law enforcement officers, prosecutors, and court and clerk staff.",
  },
  juvenile: {
    document: PO0102,
    location: "p. 4",
    quote:
      "If the Respondent is under 18 and still lives at home (is not “emancipated”), any court of record can hear the Petition. If a hearing is set, the case may be transferred to juvenile court.",
  },
  ninePeople: {
    document: PO0102,
    location: "p. 4",
    quote:
      "Please be advised that IDACS/NCIC will only allow 9 protected household members per order. If you have more than 9 household members who need protection, a second petition must be filed, and a separate order must grant protection for the additional household members that need protection.",
  },
  respondentAge: {
    document: PO0100,
    location: "p. 2",
    quote: "How old is the Respondent?",
  },
  hearingOnly: {
    document: PO0102,
    location: "p. 6",
    quote:
      "Things that can only be ordered by the Judge once a hearing has been held:",
  },
  firearmsHearing: {
    document: PO0102,
    location: "p. 6",
    quote:
      "Prohibiting the Respondent from possessing firearms, ammunition, or deadly weapons; and, If the Respondent owns a firearm, ammunition, or a deadly weapon, ordering the Respondent to surrender those items to a local law enforcement agency for the duration of the Order for Protection.",
  },
  phoneHearing: {
    document: PO0102,
    location: "p. 7",
    quote:
      "Allow Petitioner or a child to continue to use a telephone number for which Petitioner will be financially responsible.",
  },
  promptHearing: {
    document: PO0102,
    location: "p. 6",
    quote:
      "Things that can be ordered by the Judge right away, but that require a hearing to be held within 30 days:",
  },
  evictHearing: {
    document: PO0102,
    location: "p. 6",
    quote: "Evicting the Respondent from the Petitioner’s home;",
  },
  formHearingPromise: {
    document: PO0100,
    location: "p. 8",
    quote:
      "I must also ask the Court to set a date for a Hearing within thirty (30) days of today’s date.",
  },
  chargesNotRequired: {
    document: PO0102,
    location: "p. 4",
    quote:
      "In order for a person to ask for an Order for Protection because they were a victim of stalking or a sex offense, it is not necessary for criminal charges to actually be filed.",
  },
  lifetimeBox: {
    document: PO0100,
    location: "pp. 2 and 4",
    quote:
      "The date of conviction was ___________________________. As a result of this conviction, the respondent is a sex or violent offender as defined in I.C. 11-8-8-5 and is required to register as a lifetime sex or violent offender under I.C. 11-8-8-19.",
  },
  school: {
    document: PO0102,
    location: "p. 8",
    quote:
      "Make sure you list all the requested information about every court case in Paragraph 4 involving the Respondent, any child you may have with the Respondent, or yourself and note if you are in school with the Respondent, along with the school corporation so the school can be notified.",
  },
  oneRespondent: {
    document: PO0102,
    location: "p. 8",
    quote:
      "Fill in your name and the Respondent’s full name. Remember, you will need one Petition for each Respondent.",
  },
  beSpecific: {
    document: PO0102,
    location: "p. 8",
    quote:
      "Check (“X”) only the line which best applies to your case in Paragraph 2.a. Read each item carefully and fill in the necessary information. Be specific.",
  },
  clerkNoAdvice: {
    document: PO0102,
    location: "p. 7",
    quote:
      "The Clerk, the Court, and other court staff are prohibited from giving you legal advice.",
  },
  advocateReferral: {
    document: DESK,
    location: "p. 30",
    quote:
      "It is always a better practice to refer petitioners to a domestic violence advocacy agency to assist them in filling out the protection order forms. Petitioners will have confidentiality in their discussions with an advocate.",
  },
  perjury: {
    document: PO0100,
    location: "p. 8",
    quote:
      "I affirm, under the penalties for perjury, that the foregoing representations are true.",
  },
  groundsBoxes: {
    document: PO0100,
    location: "p. 1",
    quote:
      "I am filing this Petition for myself: a. I am or have been a victim of domestic or family violence; b. I am or have been a victim of a sex offense; c. I am or have been a victim of stalking; d. I am or have been a victim of repeated acts of harassment.",
  },
  notFamilyBoxes: {
    document: PO0100,
    location: "p. 2",
    quote:
      "If Respondent is not a family or household member as indicated above, but Respondent has committed stalking, a sex offense, or repeated acts of harassment (check only the line below which best applies).",
  },
  acpPhone: {
    document: PO0102,
    location: "p. 9",
    quote:
      "Call the ACP at: (317) 232-4747 or visit: https://www.in.gov/attorneygeneral/about-the-office/appeals/victim-services/address-confidentiality-program/",
  },
  acpPhoneDesk: {
    document: DESK,
    location: "p. 66",
    quote:
      "For information on the use of the Attorney General’s Address Confidentiality Program, see: https://www.in.gov/attorneygeneral/about-the-office/appeals/victim-services/address-confidentiality-program/. Call that office at 1-800-321-1907.",
  },
  acpEmail: {
    document: PO0100,
    location: "p. 3",
    quote:
      "Email the ACP at: confidential@atg.state.in.us to get information on how to participate in that program.",
  },
  onlyYouProtected: {
    document: PO0102,
    location: "p. 9",
    quote:
      "If you do not list the names of other family or household members you want protected in Paragraph 9 (and also list those people on the Confidential Form), you will be the only person protected by the Order for Protection.",
  },
  efiling: {
    document: DESK,
    location: "p. 30",
    quote:
      "The Clerk’s office should provide the Petitioner with the option to electronically file a Petition with Indiana’s Protection Order E-Filing Service Provider. This application can be accessed by visiting https://public.courts.in.gov/porefsp#/.",
  },
  formsSite: {
    document: PO0102,
    location: "p. 4",
    quote:
      "You will need to get the correct forms from the Clerk of the court, or from this Web site: https://www.in.gov/courts/iocs/publications/po-forms/.",
  },
  familyListStart: {
    document: PO0102,
    location: "pp. 2 and 3",
    quote:
      "The Petitioner and Respondent are “family or household members” if: The Petitioner and Respondent are now married to each other or used to be married to each other (“current or former spouse”); The Petitioner and Respondent are now dating each other or used to date each other; The Petitioner and the Respondent are now engaged in a sexual relationship with each other or used to be in a sexual relationship with each other; The Petitioner and the Respondent have a child in common; The Petitioner and the Respondent are related by blood or adoption.",
  },
  impermissible: {
    document: PO0102,
    location: "p. 3",
    quote:
      "“Impermissible contact” includes (but is not limited to): (1) Following or pursuing the victim; (2) Communicating with the victim in person, in writing, by telephone, by telegraph, or through electronic means; (3) Posting on social media, if the post: (A) is directed to the victim; or (B) refers to the victim, directly or indirectly.",
  },
  sexOffenseList: {
    document: PO0102,
    location: "p. 3",
    quote:
      "A “sex offense” means one of the following crimes under Indiana law (Indiana Code § 35-42-4):",
  },
  stalkingNoRelationship: {
    document: DESK,
    location: "p. 43",
    quote:
      "Stalking may occur between parties who are “family or household members,” or may occur between parties who do not have a “family or household member” relationship.",
  },
  exParteRare: {
    document: PO0102,
    location: "p. 7",
    quote:
      "An ex parte order is rare in the justice system. Ex parte orders are granted by courts in exceptional circumstances.",
  },
  immediateNote: {
    document: PO0100,
    location: "p. 4",
    quote:
      "The following requested relief may be granted immediately by the Judge without a hearing. However, if the petition is based on harassment alone, the relief may be granted ONLY after notice to the Respondent and after a hearing to be held within thirty (30) days.",
  },
  tutorialIncident: {
    document: TUTORIAL,
    location: "Incidents step",
    quote:
      "List each incident separately, and include what happened, when and where it happened, how it happened and who saw it. You must list at least one witness for each incident. A witness is anyone that is present during the time of the incident. You must include yourself if you were present.",
  },
  tutorialHousehold: {
    document: TUTORIAL,
    location: "Household members step",
    quote:
      "Provide the names and information for all the members of your household. This information is used for the protection of those household members and may be used by law enforcement in the event they need to respond to your home.",
  },
  tutorialRequired: {
    document: TUTORIAL,
    location: "Household members step",
    quote: "Any field with a \" * \" is required. Provide as much information as possible.",
  },
  tutorialRespondent: {
    document: TUTORIAL,
    location: "Respondent step",
    quote:
      "You MUST have the Respondent's real name. In order to help police enforce the protection order it is helpful to have the Respondent's date of birth, social security number, and current address.",
  },
  tutorialReliefFields: {
    document: TUTORIAL,
    location: "Relief step",
    quote:
      "Select each immediate relief you would like the court to grant. Again, depending on the relief requested, you may be asked to complete additional fields.",
  },
  tutorialPublicAddress: {
    document: TUTORIAL,
    location: "Public mailing address step",
    quote:
      "If you are proceeding without an attorney, you must enter a public mailing address. This address will not be kept secret.",
  },
  tutorialSignature: {
    document: TUTORIAL,
    location: "Signature step",
    quote:
      "An electronic signature is designated by the symbol “/s/” followed by your typed name. This type of signature is allowed when e-filing for a protective order.",
  },
  serviceInfo: {
    document: PO0102,
    location: "p. 1",
    quote:
      "In order to assist law enforcement in enforcing the Order for Protection you should have the Respondent’s date of birth and/or Social Security number and current address. The Respondent’s current address may also be necessary for the Court to grant certain forms of other relief.",
  },
  registryNeedsDob: {
    document: PO0102,
    location: "p. 1",
    quote:
      "Unless the Petitioner provides the Respondent’s date of birth or social security number, the protection order cannot be entered into the national Protection Order Registry.",
  },
  serviceAddress: {
    document: PO0102,
    location: "p. 8, item 3",
    quote:
      "A correct, current address is helpful so that the Respondent can be served with copies of the court’s orders and other papers. If the Respondent is not served with those copies, they may not be held responsible for violating the order.",
  },
  noFilingFees: {
    document: PO0102,
    location: "p. 8, item 1",
    quote:
      "There are no fees associated with this kind of case. You should not be asked to pay a filing fee, a service of process fee, a witness fee, or a subpoena fee.",
  },
  noFees: {
    document: PO0102,
    location: "p. 8, item 1",
    quote:
      "There are no fees associated with this kind of case. You should not be asked to pay a filing fee, a service of process fee, a witness fee, or a subpoena fee.",
  },
  confidentialWithPetition: {
    document: PO0102,
    location: "p. 5, item 2",
    quote: "This form must be submitted with the Petition at the time the case is filed.",
  },
  noticeOfExclusion: {
    document: PO0102,
    location: "p. 5, item 3",
    quote:
      "Notice of Exclusion Form. This Notice informs anyone reviewing the Court file that the Confidential Form, a document excluded from public access under Indiana law, has been filed with the Court. This form must be submitted with the Confidential Form at the time the case is filed.",
  },
  countyAndCourt: {
    document: PO0102,
    location: "p. 8, item 5a",
    quote: "Fill in the name of the county where the case will be filed and the court name.",
  },
  bothNames: {
    document: PO0102,
    location: "p. 8, item 5b",
    quote: "Fill in your name and the Respondent’s full name.",
  },
  captionNames: {
    document: PO0100,
    location: "p. 1, caption",
    quote: "____, Petitioner (Your Name) vs. ____, Respondent (Person to be Restrained)",
  },
  signAndDate: {
    document: PO0102,
    location: "p. 9, item 5h",
    quote: "Remember to sign and date the Petition.",
  },
  signatureBlock: {
    document: PO0100,
    location: "p. 8",
    quote: "DATE: ____ PETITIONER (Signature) ____ PETITIONER (Type or print name)",
  },
  reliefCheckAll: {
    document: PO0100,
    location: "p. 4, paragraph 9",
    quote: "I am asking the Court to order the following relief (check all which apply):",
  },
  familyNamesBlank: {
    document: PO0100,
    location: "p. 4, paragraph 9",
    quote:
      "Prohibit the Respondent from committing, or threatening to commit, acts of domestic or family violence, stalking, or sex offenses against my family or household members, whose names are:",
  },
  childrenRelief: {
    document: PO0100,
    location: "p. 6, paragraph 9",
    quote: "Specify the arrangements for parenting time with our minor child(ren)",
  },
  judgesSeeGaps: {
    document: TRANSCRIPT,
    location: "14:03:31 (Magistrate Taylor Beaty)",
    quote:
      "E-filing, we still would probably across the board deny the vast majority of protective orders because of deficiencies in the actual information provided.",
  },
  judgeOneIncident: {
    document: TRANSCRIPT,
    location: "14:04:41 to 14:04:53 (Magistrate Brian Cook)",
    quote:
      "we have to go under our stalking clause, and stalking is a repeated course of conduct, so two or more incidents. They only listed the one. It's denied.",
  },
} as const satisfies Record<string, Citation>;
