export interface Resource {
  name: string;
  detail: string;
  href?: string;
  source: string;
}

export const RESOURCES: Resource[] = [
  {
    name: "Emergency help",
    detail: "If you are in danger now, call 911.",
    source: "General safety step. Not a substitute for a court order.",
  },
  {
    name: "Indiana Coalition Against Domestic Violence hotline",
    detail:
      "1-800-332-7385. The Indiana Judicial Branch says this is a 24-hour statewide hotline for help finding an advocate or a shelter.",
    href: "https://www.in.gov/courts/selfservice/protection-orders/",
    source:
      "Indiana Judicial Branch, Self-Service Legal Center, “Getting a Protection Order,” verified on in.gov.",
  },
  {
    name: "Find a local program",
    detail:
      "The same court page links to the Indiana Coalition Against Domestic Violence and its list of domestic-violence programs.",
    href: "http://icadvinc.org/domestic-violence-programs/",
    source: "Link published on the Indiana Judicial Branch protection-order page.",
  },
  {
    name: "Coalition home page",
    detail: "Indiana Coalition Against Domestic Violence.",
    href: "http://www.icadvinc.org/",
    source: "Link published on the Indiana Judicial Branch protection-order page.",
  },
  {
    name: "Court self-help: getting a protection order",
    detail:
      "How working with an advocate works, and a list of advocate programs by county.",
    href: "https://www.in.gov/courts/selfservice/protection-orders/",
    source: "Indiana Judicial Branch.",
  },
  {
    name: "Getting legal help",
    detail:
      "The court page says court staff cannot give legal advice and points people to a lawyer.",
    href: "https://www.in.gov/courts/selfservice/legal-help",
    source: "Linked from the Indiana Judicial Branch protection-order page.",
  },
  {
    name: "Interpreter or disability accommodation",
    detail:
      "Indiana law says a party or witness who cannot speak or understand English is entitled to an interpreter. For a disability accommodation, the court page says to contact the bailiff of the court hearing your case, at least 10 days ahead if you can.",
    href: "https://www.in.gov/courts/policies/ada",
    source: "Indiana Judicial Branch, “ADA Accommodations,” quoting Indiana Code 34-45-1-3, verified on in.gov Dec 3, 2026.",
  },
  {
    name: "Indiana Legal Help",
    detail: "Indiana legal information for the public. It lets you email a lawyer a question for free.",
    href: "https://indianalegalhelp.org/",
    source: "Linked from the Indiana Judicial Branch “Getting legal help” page.",
  },
  {
    name: "Official protection-order forms",
    detail: "PO-0100, PO-0102, PO-0104, and the other forms, from the court.",
    href: "https://www.in.gov/courts/iocs/publications/po-forms/",
    source: "Printed in PO-0102, page 4.",
  },
  {
    name: "Turn in a petition online (e-filing)",
    detail:
      "Indiana’s Protection Order E-Filing Service Provider. The deskbook says the clerk should offer this option.",
    href: "https://public.courts.in.gov/porefsp#/",
    source: "Protection Order Deskbook, page 30.",
  },
  {
    name: "Address Confidentiality Program",
    detail:
      "PO-0102 lists (317) 232-4747. The deskbook lists 1-800-321-1907. PO-0100 lists confidential@atg.state.in.us. The web address below is printed in both PO-0102 and the deskbook. Use the program’s own page to confirm the current phone number.",
    href: "https://www.in.gov/attorneygeneral/about-the-office/appeals/victim-services/address-confidentiality-program/",
    source: "PO-0102 p. 9, PO-0100 p. 3, and Protection Order Deskbook p. 66.",
  },
];
