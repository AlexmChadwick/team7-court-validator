import { C, PO0100 } from "../domain/citations";
import type { Citation, Petition } from "../domain/types";

export interface NextStep {
  id: string;
  text: string;
  sources: Citation[];
}

/** The hearing sentence printed on page 8 of PO-0100, quoted as written. */
const MISSED_HEARING: Citation = {
  document: PO0100,
  location: "p. 8",
  quote:
    "I understand that if a Hearing is set, and if I fail to appear for the Hearing, the Court may terminate the Ex Parte Order and/or dismiss the case.",
};

/** The privacy reminder shown before download. Each line follows the form and PO-0102 in the repo. */
export const PUBLIC_REMINDER: NextStep[] = [
  {
    id: "public",
    text: "PO-0100 is a public document. A copy goes in the court's file and may be sent to the respondent.",
    sources: [C.publicDoc],
  },
  {
    id: "address",
    text: "Do not put an address you keep private on it. Paragraph 6 is not kept secret, so use a mailing address you are comfortable having public.",
    sources: [C.publicAddress],
  },
  {
    id: "confidential",
    text: "Your private details go on the Confidential Form, PO-0104. This tool does not fill in PO-0104.",
    sources: [C.confidentialAccess, C.confidentialWithPetition],
  },
];

/**
 * What to do after the download. Every line comes from PO-0102, the form itself, the Deskbook, or
 * the e-filing tutorial, as quoted in src/domain/citations.ts. Nothing here adds a rule or a deadline.
 */
export function nextSteps(petition: Petition): NextStep[] {
  const reliesOnOthers =
    petition.knowledge === "information-belief" ||
    petition.knowledge === "both" ||
    petition.incidents.some((incident) => incident.presence === "someone-else");
  const steps: NextStep[] = [
    {
      id: "sign",
      text: "Print the filled PO-0100. Read every page, then sign and date it by hand. The signature and date lines are left blank for you.",
      sources: [C.signAndDate, C.signatureBlock],
    },
    {
      id: "confidential",
      text: "Fill out the Confidential Form, PO-0104, and the Notice of Exclusion. They are separate forms that this tool does not make. They go to the court with the petition.",
      sources: [C.confidentialWithPetition, C.noticeOfExclusion, C.formsSite],
    },
  ];
  if (reliesOnOthers) {
    steps.push({
      id: "affidavits",
      text: "If some facts come from what other people saw or told you, attach sworn statements (affidavits) from those people. They may also have to come to court.",
      sources: [C.affidavitAttach, C.affidavitAppear],
    });
  }
  steps.push(
    {
      id: "file",
      text: "Give it to the clerk in your county. You can also turn it in online through Indiana's Protection Order E-Filing Service at public.courts.in.gov/porefsp. When you turn it in online, you sign by typing /s/ and your name.",
      sources: [C.efiling, C.tutorialSignature],
    },
    {
      id: "fees",
      text: "The instructions say there is no fee for this kind of case.",
      sources: [C.noFees],
    },
    {
      id: "hearing",
      text: "If a hearing is set, go to it. The form says the court may end the order or dismiss the case if you do not appear.",
      sources: [MISSED_HEARING],
    },
    {
      id: "help",
      text: "Court staff cannot give legal advice. An advocate can help you with the forms, and what you tell an advocate is confidential.",
      sources: [C.clerkNoAdvice, C.advocateReferral],
    },
  );
  return steps;
}
