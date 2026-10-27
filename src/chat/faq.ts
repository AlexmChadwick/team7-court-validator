/** Saved answers used when the AI assistant is unavailable. Facts match the service prompt. */

export interface ChatLink {
  title: string;
  url: string;
}

export interface FaqAnswer {
  answer: string;
  links: ChatLink[];
  urgent?: boolean;
}

export const LINKS = {
  selfService: {
    title: "Getting a Protection Order (Indiana Courts)",
    url: "https://www.in.gov/courts/selfservice/protection-orders/",
  },
  forms: {
    title: "Official protection order forms (Indiana Courts)",
    url: "https://www.in.gov/courts/iocs/publications/po-forms/",
  },
  efile: { title: "Protection order e-filing (Indiana)", url: "https://public.courts.in.gov/porefsp" },
  legalHelp: { title: "Getting Legal Help (Indiana Courts)", url: "https://www.in.gov/courts/selfservice/legal-help" },
  ilh: { title: "Indiana Legal Help", url: "https://indianalegalhelp.org/" },
  icadv: { title: "Indiana Coalition Against Domestic Violence", url: "https://icadvinc.org/" },
  hotline: { title: "National Domestic Violence Hotline", url: "https://www.thehotline.org/" },
  map: { title: "Resource map for this site", url: "/map" },
  checker: { title: "Check a finished petition", url: "/upload" },
  help: { title: "Get help (this site)", url: "/help" },
} satisfies Record<string, ChatLink>;

export const SAFETY_ANSWER =
  "If you are in danger right now, call 911. You can also reach the National Domestic Violence Hotline any time at 1-800-799-7233, or the Indiana Coalition Against Domestic Violence hotline at 1-800-332-7385.";

interface FaqEntry {
  id: string;
  keywords: RegExp;
  answer: string;
  links: ChatLink[];
}

const ENTRIES: FaqEntry[] = [
  {
    id: "privacy",
    keywords: /\b(privacy|private|safe to use|store|stored|saved?|upload(ed)?|data|track|tracked|confidential)\b/i,
    answer:
      "The checker reads your file on your own device. The file is not uploaded, and this site stores nothing. If you choose the optional writing review, a redacted copy of your narrative goes to an AI service. This chat also sends what you type to an AI service, so please do not type your name, address, phone number, or case number.",
    links: [LINKS.checker],
  },
  {
    id: "checker",
    keywords: /\b(checker|this (tool|site|website)|what (does|do) (this|it)|validator|practice check|po-?0100 check)\b/i,
    answer:
      "This tool checks a finished PO-0100 petition for gaps that match published reasons petitions are denied, and it shows where each point comes from. It does not file anything, does not predict what a judge will do, and is not legal advice.",
    links: [LINKS.checker, LINKS.help],
  },
  {
    id: "forms",
    keywords: /\b(forms?|po-?0100|po-?0102|paperwork|download|blank)\b/i,
    answer:
      "The Indiana courts publish the official protection order forms, including the PO-0100 petition and its instructions. Use the official versions. Court staff cannot give legal advice, but an advocate can walk you through them.",
    links: [LINKS.forms, LINKS.selfService],
  },
  {
    id: "efile",
    keywords: /\b(how (do|does|to|can)|process|steps?|file|filing|e-?fil(e|ing)|apply|start)\b/i,
    answer:
      "In Indiana, a protection order petition can be filed online. An advocate can interview you, prepare the petition electronically, and let you review and edit it before it is filed. A judge then decides. The Indiana Courts self-help page explains the steps.",
    links: [LINKS.selfService, LINKS.efile],
  },
  {
    id: "legal",
    keywords: /\b(lawyer|attorney|legal (help|aid|advice)|free|afford|cost|fee|fees|pay)\b/i,
    answer:
      "Court and clerk staff must stay neutral, so they cannot give legal advice. A lawyer can. Indiana Legal Help lists free and low-cost legal aid, and Indiana Legal Services is a nonprofit law firm. In Marion County the clerk says there is no cost to file a protective order. Other counties can differ, so ask your county clerk or an advocate.",
    links: [LINKS.ilh, LINKS.legalHelp],
  },
  {
    id: "advocate",
    keywords: /\b(advocate|shelter|hotline|counsel(or|ing)|support|local (program|office|help)|near me|map)\b/i,
    answer:
      "A domestic violence advocate can help you find safe next steps and prepare a petition. The Indiana Coalition Against Domestic Violence hotline is 1-800-332-7385 and can help you find a local program. The map on this site lists courts, legal aid, and advocacy groups.",
    links: [LINKS.icadv, LINKS.map],
  },
  {
    id: "what",
    keywords: /\b(what is|what's|define|meaning|protection order|protective order|restraining|who can|eligib|qualif)\b/i,
    answer:
      "A protection order is a court order that can limit contact from another person. Who can ask for one, and for what, depends on the facts and on Indiana law. I can only give general information. An advocate or a lawyer can tell you whether it fits your situation.",
    links: [LINKS.selfService],
  },
];

export const DEFAULT_ANSWER: FaqAnswer = {
  answer:
    "I am not sure about that one. I can answer general questions about Indiana protection orders, the PO-0100 steps, this checker, and where to find help. For anything about your own situation, an advocate or a lawyer is the best person to ask.",
  links: [LINKS.selfService, LINKS.help],
};

export const CRISIS_PATTERN =
  /\b(kill(ing)? me|hurt(ing)? me|hit(ting)? me|beat(ing)? me|choke|strangle|threaten(ed|ing)? (me|to)|in danger|not safe|unsafe|afraid for my life|he has a (gun|weapon)|she has a (gun|weapon)|suicid|kill myself|end my life|emergency|right now|being abused|abusing me|hurting (my|the) (kid|child|children|baby))\b/i;

export function isCrisis(text: string): boolean {
  return CRISIS_PATTERN.test(text);
}

/** Best saved answer for a question. Crisis wording always gets the safety answer first. */
export function faqAnswer(question: string): FaqAnswer {
  if (isCrisis(question)) {
    return { answer: SAFETY_ANSWER, links: [LINKS.hotline, LINKS.icadv], urgent: true };
  }
  for (const entry of ENTRIES) {
    if (entry.keywords.test(question)) return { answer: entry.answer, links: entry.links };
  }
  return DEFAULT_ANSWER;
}

export const STARTER_QUESTIONS = [
  "What is a protection order?",
  "How does filing a PO-0100 work?",
  "What does this checker do?",
  "Where can I get free legal help?",
  "Is my information private here?",
  "How do I find a local advocate?",
];
