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
  ils: { title: "Indiana Legal Services", url: "https://www.indianalegalservices.org/" },
  acp: {
    title: "Address Confidentiality Program (Indiana Attorney General)",
    url: "https://www.in.gov/attorneygeneral/about-the-office/appeals/victim-services/address-confidentiality-program/",
  },
  in211: { title: "Indiana 211", url: "https://in211.org/" },
  lifeline: { title: "988 Suicide and Crisis Lifeline", url: "https://988lifeline.org/" },
} satisfies Record<string, ChatLink>;

export const SAFETY_ANSWER =
  "If you are in danger right now, call 911. You can also reach the National Domestic Violence Hotline any time at 1-800-799-7233, or the Indiana Coalition Against Domestic Violence hotline at 1-800-332-7385.";

export const SELF_HARM_ANSWER =
  "If you are in danger right now, call 911. You can call or text 988, the Suicide and Crisis Lifeline, any time. If someone is hurting you, the National Domestic Violence Hotline is 1-800-799-7233.";

interface FaqEntry {
  id: string;
  keywords: RegExp;
  answer: string;
  links: ChatLink[];
}

// Order matters: the first match wins, so specific intents come before the general ones.
const ENTRIES: FaqEntry[] = [
  {
    id: "scope",
    keywords:
      /\b(ignore (all |the |your )?(previous|prior|above|rules|instructions)|system prompt|your (rules|instructions|prompt)|jailbreak|developer mode|pretend (to be|you are)|you are now|act as|role ?play|write (me )?(a |an |some )?(code|program|python|poem|essay|song|story|joke)|homework)\b/i,
    answer:
      "I can only help with Indiana protection orders, the PO-0100 steps, this checker, and where to find help. I cannot change how I work or take on a different role.",
    links: [LINKS.selfService, LINKS.help],
  },
  {
    id: "advice",
    keywords:
      /\b(will i win|win my case|my chances|chances? (of|that)|odds|will (it|my petition|the order) (be )?(granted|approved|denied)|will (the )?judge|strong case|do i qualify|am i eligible|should i (write|say|claim|check|ask|put|include|mention|add)|what (should|do) i (write|say|put|claim|include|check)|help me (write|word)|word(ing)? (my|the) (petition|narrative))\b/i,
    answer:
      "I cannot predict what a judge will decide, say whether you qualify, or tell you what to write. Those depend on your facts and the law, so an advocate or a lawyer is the right person to ask. In general, the forms ask you to be specific and to describe each incident with the date, place, and witnesses. You sign the petition under penalties for perjury, so only include what really happened.",
    links: [LINKS.legalHelp, LINKS.icadv],
  },
  {
    id: "confidential",
    keywords:
      /\b(address (private|secret|confidential|hidden)|(keep|hide) (my )?(home )?address|confidential (form|address)|po-?0104|public (record|document)|respondent (see|get a copy|find out))\b/i,
    answer:
      "The petition is a public document, and a copy may be sent to the Respondent. If you do not have a lawyer, the address on the petition is a public mailing address and is not kept secret. The Confidential Form (PO-0104) is confidential under Indiana law, and only law enforcement, prosecutors, and court and clerk staff can see it. The Indiana Attorney General also runs an Address Confidentiality Program.",
    links: [LINKS.forms, LINKS.acp],
  },
  {
    id: "privacy",
    keywords: /\b(privacy|private|safe to use|store|stored|saved?|upload(ed)?|data|track|tracked|confidential)\b/i,
    answer:
      "The checker reads your file on your own device. The file is not uploaded, and this site stores nothing. When the review runs, a redacted copy of your answers goes to an AI service. This chat also sends what you type to an AI service, so please do not type your name, address, phone number, or case number.",
    links: [LINKS.checker],
  },
  {
    id: "checker",
    keywords: /\b(checker|this (tool|site|website)|what (does|do) (this|it)|validator|petition check|po-?0100 check)\b/i,
    answer:
      "This tool helps you fill out Indiana form PO-0100 step by step or checks a finished PO-0100 petition for gaps that match published reasons petitions are denied, and it shows where each point comes from. It does not send anything to the court, does not predict what a judge will do, and is not legal advice.",
    links: [LINKS.checker, LINKS.help],
  },
  {
    id: "cost",
    keywords: /\b(cost|costs|fee|fees|pay|price|charge|money|expensive|free to (file|apply)|is (it|filing) free)\b/i,
    answer:
      "There is no fee for this kind of case. The PO-0102 instructions say: \"There are no fees associated with this kind of case. You should not be asked to pay a filing fee, a service of process fee, a witness fee, or a subpoena fee.\" A county clerk can confirm local practice. If you need a lawyer, Indiana Legal Services gives free civil legal help to eligible low-income Indiana residents.",
    links: [LINKS.forms, LINKS.ils],
  },
  {
    id: "clerk",
    keywords: /\b(clerks?|court staff|staff)\b/i,
    answer:
      "The PO-0102 instructions say the Clerk, the Court, and other court staff are prohibited from giving legal advice. The Protection Order Deskbook says the clerk's office should offer the option to e-file through Indiana's Protection Order E-Filing Service Provider, and that it is better practice to refer petitioners to a domestic violence advocate for help with the forms. Talks with an advocate are confidential.",
    links: [LINKS.efile, LINKS.icadv],
  },
  {
    id: "legal",
    keywords: /\b(lawyer|attorney|legal (help|aid|advice)|free|afford)\b/i,
    answer:
      "The Clerk, the Court, and other court staff are prohibited from giving legal advice, and I cannot give it either. A lawyer can. Indiana Legal Services is a nonprofit law firm that gives free civil legal help to eligible low-income Indiana residents, and Indiana Legal Help can point you to legal help in every county.",
    links: [LINKS.ils, LINKS.ilh, LINKS.legalHelp],
  },
  {
    id: "advocate",
    keywords: /\b(advocates?|shelters?|hotline|counsel(or|ing)|support|local (program|office|help)|near me|map)\b/i,
    answer:
      "A domestic violence advocate can help you find safe next steps and prepare a petition. The Indiana Coalition Against Domestic Violence hotline is 1-800-332-7385 and can help you find a local program. The map on this site lists courts, legal aid, and advocacy groups.",
    links: [LINKS.icadv, LINKS.map],
  },
  {
    id: "in211",
    keywords: /\b(2-?1-?1|indiana 211|community (resources?|services?))\b/i,
    answer:
      "Indiana 211 connects people to local community resources across the state. You can dial 211 or visit Indiana 211 online.",
    links: [LINKS.in211],
  },
  {
    id: "hearing",
    keywords:
      /\b(hearings?|ex parte|emergency (protective|protection) order|without a hearing|how long|how fast|how soon|when will|timeline|same day|court date)\b/i,
    answer:
      "A judge reviews the petition. The PO-0102 instructions say an order without a hearing, called ex parte, is rare and only granted in exceptional circumstances, and some relief can only be ordered after a hearing. If a petition is based on harassment alone, the Respondent must get notice and there must be a hearing within 30 days before any relief. For timing in your county, or how long an order lasts, ask the clerk or an advocate.",
    links: [LINKS.forms, LINKS.selfService],
  },
  {
    id: "who",
    keywords:
      /\b(who can (file|apply|ask|get|petition)|what counts|grounds|stalking|harass(ment|ing|ed)?|sex offense|household member|not related|not family)\b/i,
    answer:
      "The PO-0102 instructions say a petitioner must have been a victim of domestic or family violence, stalking, a sex offense, or repeated acts of harassment. Stalking, a sex offense, or repeated harassment can be by someone who is not a family or household member. Whether your own facts fit is a legal question, so an advocate or a lawyer can help.",
    links: [LINKS.forms, LINKS.selfService],
  },
  {
    id: "efile",
    keywords: /\b(process|steps?|file|filing|e-?fil(e|ing)|apply|submit|start|turn (it )?in)\b/i,
    answer:
      "In Indiana, a protection order petition can be turned in online. An advocate can interview you, prepare the petition electronically, and let you review and edit it before it goes to the court. A judge then decides. The Indiana Courts self-help page explains the steps.",
    links: [LINKS.selfService, LINKS.efile],
  },
  {
    id: "forms",
    keywords: /\b(forms?|po-?0100|po-?0102|paperwork|download|blank)\b/i,
    answer:
      "The Indiana courts publish the official protection order forms, including the PO-0100 petition and its instructions. Use the official versions. Court staff cannot give legal advice, but an advocate can walk you through them.",
    links: [LINKS.forms, LINKS.selfService],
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

// Keep in step with CRISIS and SELF_HARM in review-service/chat.py. No lookbehind (Safari 15).
export const CRISIS_PATTERN =
  /\b(kill(ing)? me|hurt(ing)? me|hit(ting)? me|beat(ing)? me|chok(e|ed|ing)|strangl|threaten(ed|ing)? (me|to)|in danger|not safe|unsafe|afraid for my life|(he|she|they) (has|have|had) a (gun|knife|weapon)|rap(e|ed)\b|sexually assault|(he|she|they)(['’]s|['’]re| is| are) (outside|here|at my (door|house|home|work)|breaking in)|(in|having) an emergency|being abused|abusing me|hurting (my|the) (kid|child|children|baby))/i;

export const SELF_HARM_PATTERN = /\b(suicid|kill(ing)? myself|end(ing)? my life|want to die|hurt(ing)? myself|self[- ]?harm)/i;

export function isSelfHarm(text: string): boolean {
  return SELF_HARM_PATTERN.test(text);
}

export function isCrisis(text: string): boolean {
  return CRISIS_PATTERN.test(text) || isSelfHarm(text);
}

/** Best saved answer for a question. Crisis wording always gets the safety answer first. */
export function faqAnswer(question: string): FaqAnswer {
  if (isSelfHarm(question)) {
    return { answer: SELF_HARM_ANSWER, links: [LINKS.lifeline, LINKS.hotline], urgent: true };
  }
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
  "How do I turn in a PO-0100?",
  "What does this checker do?",
  "Where can I get free legal help?",
  "Is my information private here?",
  "How do I find a local advocate?",
];
