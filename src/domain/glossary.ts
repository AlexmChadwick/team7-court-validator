import { C } from "./citations";
import type { Citation } from "./types";

export interface GlossaryTerm {
  id: string;
  term: string;
  plain: string;
  citation: Citation;
  also?: Citation;
}

export const GLOSSARY: GlossaryTerm[] = [
  {
    id: "petitioner",
    term: "Petitioner",
    plain:
      "The petitioner is the person who asks the court for an order for protection. On form PO-0100, that is you, if you are filing for yourself.",
    citation: {
      document: C.whoCanFile.document,
      location: "p. 1",
      quote:
        "The protected person is called the “Petitioner.” The Petitioner must file a Petition in a court of record, against the other person, called the “Respondent.”",
    },
  },
  {
    id: "respondent",
    term: "Respondent",
    plain:
      "The respondent is the person you want the order to cover. The instructions say you need that person’s correct name to file. There is one respondent per case.",
    citation: C.oneRespondent,
  },
  {
    id: "order",
    term: "Order for protection",
    plain:
      "An order for protection is a court order under the Indiana Civil Protection Order Act. The instructions say there are two kinds: an ex parte order, which may be issued without a hearing, and an order issued after a hearing. Orders normally last 2 years unless the judge sets a different time.",
    citation: {
      document: C.whoCanFile.document,
      location: "p. 1",
      quote:
        "Under the Indiana Civil Protection Order Act (Ind. Code § 34-26-5), courts can issue orders to protect people from domestic or family violence, stalking, a sex offense, or harassment.",
    },
  },
  {
    id: "ex-parte",
    term: "Ex parte",
    plain:
      "Ex parte means one-sided. The judge hears only from you before signing. The instructions say this is rare and is not automatic. The other person still gets a chance to ask for a hearing.",
    citation: C.exParteMeaning,
    also: C.exParteNotAuto,
  },
  {
    id: "family",
    term: "Family or household member",
    plain:
      "The instructions use this phrase for a current or former spouse, someone you date or dated, a sexual relationship, a child in common, relatives by blood, adoption, or marriage, and some guardian, ward, custodian, or foster relationships. A minor child of a person in one of those relationships can count too. The form lists the lines to check. Stalking, a sex offense, and harassment do not require this relationship.",
    citation: C.familyListStart,
    also: C.deskFamily,
  },
  {
    id: "domestic",
    term: "Domestic or family violence",
    plain:
      "The instructions say this means a family or household member did one or more of these: tried, threatened, or caused physical harm; caused fear of physical harm; forced a sexual act; or hurt or killed an animal to frighten a family or household member.",
    citation: C.dvDefine,
  },
  {
    id: "stalking",
    term: "Stalking",
    plain:
      "Stalking is a knowing or intentional course of conduct. A course of conduct means two or more incidents of repeated or continuing harassment. The conduct would cause a reasonable person to feel terrorized, frightened, intimidated, or threatened, and it did cause the victim to feel that way. A criminal charge is not required.",
    citation: C.stalkingDefineFull,
    also: C.deskStalkingCount,
  },
  {
    id: "harassment",
    term: "Harassment",
    plain:
      "The form talks about repeated acts of harassment. The instructions describe conduct directed at a person, including repeated or continuing contact that is not allowed, that would cause a reasonable person emotional distress and does cause that distress. The deskbook says “repeated” means more than once. Lawful picketing in a labor dispute is not harassment. The instruction booklet and the deskbook cite different code sections for this definition. Both are shown. This tool does not decide which citation a court would use.",
    citation: C.harassmentDefinePo,
    also: C.harassmentDefineDesk,
  },
  {
    id: "contact",
    term: "Impermissible contact",
    plain:
      "The instructions give examples: following or pursuing the person; communicating in person, in writing, by phone, or electronically; and some social-media posts directed at the person or referring to the person.",
    citation: C.impermissible,
  },
  {
    id: "sex-offense",
    term: "Sex offense",
    plain:
      "The instructions point to crimes listed in Indiana Code § 35-42-4, including rape and sexual battery. You do not have to use those legal names in the story. A criminal charge does not have to be filed before you can ask for an order. This tool does not ask you to describe anything graphic.",
    citation: C.sexOffenseList,
    also: C.chargesNotRequired,
  },
  {
    id: "venue",
    term: "County and venue",
    plain:
      "Venue means which county can hear the case. The deskbook says the petition is filed in the county where you live now or for a short time, where the respondent lives, or where the act happened. There is no minimum number of days you must have lived there.",
    citation: C.venue,
    also: C.noMinimum,
  },
  {
    id: "confidential",
    term: "Confidential form (PO-0104)",
    plain:
      "PO-0104 is a separate form. The instructions say the information on it is for law enforcement, prosecutors, and court staff. Home address, date of birth, and Social Security number belong there, not on the public petition. The public petition may be sent to the respondent.",
    citation: C.confidentialForm,
    also: C.publicDoc,
  },
  {
    id: "affidavit",
    term: "Affidavit",
    plain:
      "An affidavit is a sworn written statement. If you did not see the events yourself and you are relying on what someone else saw, the instructions say you must attach that person’s affidavit. That person may also have to come to court.",
    citation: C.affidavitAttach,
    also: C.affidavitDenial,
  },
  {
    id: "advocate",
    term: "Advocate",
    plain:
      "An advocate is a person at a domestic-violence program who can help you with safety planning and with the forms. The deskbook says those talks are confidential. An advocate is not the clerk. The clerk, the court, and court staff cannot give legal advice.",
    citation: C.advocateReferral,
    also: C.clerkNoAdvice,
  },
];

export function getTerm(id: string): GlossaryTerm | undefined {
  return GLOSSARY.find((term) => term.id === id);
}
