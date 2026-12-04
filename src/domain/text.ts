import { stripIdioms } from "./idioms";
import type { ActType, Incident } from "./types";

const DATE_MISSING = new Set([
  "",
  "unknown",
  "unsure",
  "n/a",
  "na",
  "none",
  "not sure",
  "?",
  "-",
  "--",
  "idk",
  "somewhere",
  "around",
  "no se",
  "desconocido",
  "desconocida",
  "no me acuerdo",
  "no recuerdo",
  "no estoy segura",
  "no estoy seguro",
]);

const PLACE_MISSING = new Set([
  "",
  "unknown",
  "unsure",
  "n/a",
  "na",
  "none",
  "somewhere",
  "around",
  "various",
  "anywhere",
  "?",
  "-",
  "no se",
  "desconocido",
  "desconocida",
  "en cualquier lugar",
  "en algun lugar",
  "por ahi",
]);

const PLACE_THIN = new Set([
  "home",
  "house",
  "my house",
  "my home",
  "work",
  "my work",
  "school",
  "car",
  "outside",
  "apartment",
  "the apartment",
  "town",
  "nearby",
  "casa",
  "mi casa",
  "su casa",
  "trabajo",
  "mi trabajo",
  "su trabajo",
  "apartamento",
  "el apartamento",
  "mi apartamento",
  "afuera",
  "calle",
  "la calle",
  "en la calle",
  "estacionamiento",
  "el estacionamiento",
  "el parqueo",
  "parqueo",
  "escuela",
  "la escuela",
  "el carro",
  "mi carro",
  "el auto",
  "mi auto",
]);

/**
 * A general place with only an article or possessive in front, such as
 * "his house" or "the parking lot". This list is the tool's own heuristic.
 */
const GENERIC_PLACE =
  /^(?:(?:at|in|on|near|outside|inside|en|cerca de|afuera de|dentro de)\s+)?(?:(?:my|his|her|their|our|the|a|an|mi|su|el|la|los|las|un|una)\s+)?(?:house|home|apartment|place|car|truck|work|job|school|room|bedroom|kitchen|yard|driveway|street|parking lot|store|office|porch|garage|outside|casa|hogar|apartamento|trabajo|empleo|escuela|cuarto|habitaci[oó]n|cocina|patio|calle|estacionamiento|parqueo|tienda|oficina|garaje|carro|auto|troca)$/i;

const VAGUE_PHRASES = [
  "was mean",
  "was abusive",
  "abused me",
  "was violent",
  "harassed me",
  "threatened me",
  "scared me",
  "bothered me",
  "it was bad",
  "stuff happened",
  "was bad to me",
  "inappropriate behavior",
  "stalked me",
  "era abusivo",
  "era abusiva",
  "fue abusivo",
  "fue abusiva",
  "abuso de mi",
  "era violento",
  "era violenta",
  "fue violento",
  "fue violenta",
  "me acoso",
  "me amenazo",
  "me asusto",
  "se porto mal",
  "comportamiento inapropiado",
  "cosas malas",
];

const SPECIFIC_ACT =
  /\b(?:hit|hits|hitting|hiting|hitted|punch(?:ed|ing)?|punchd|slap(?:ped|ping)?|slap(?:ed|ing)|push(?:ed|ing)?|shov(?:e|ed|ing)|grab(?:bed|bing)?|grab(?:ed|ing)|chok(?:e|ed|ing)|chock(?:ed|ing)?|strangl(?:e|ed|ing)|straggl(?:ed|ing)?|strag(?:g)?l(?:ed|ing|es)?|kick(?:ed|ing)?|thr(?:ew|ow|own)|follow(?:ed|ing|s)?|folow(?:ed|ing|s)?|text(?:s|ed|ing)?|call(?:ed|ing|s)?|email(?:ed|ing|s)?|messag(?:e|ed|es|ing)|mesag(?:e|ed|es|ing)|broke|broken|smash(?:ed|ing)?|gun|knife|knif|weapon|wepon|pinned|blocked|trapped|spied|posted|drove|driving|yelled|yel(?:led|ing)?|screamed|screem(?:ed|ing)?|shouted|knocked|banged|slammed|beat|beaten|beating|bit (?:me|my|him|her)|bitten|bite|dragged|drag(?:ed|ing)|dragging|stabbed|stabbing|scratched|tackled|elbowed|smothered|headbutted|spat|spit|kill|tracked|tracker|tracking|parked|watched|golpe(?:[oó]|aron|ando|ar|es)?|pegu?[eéóo]|pegando|pegar|empuj(?:[oó]|aron|ando|ar|ones)?|agarr(?:[oó]|aron|ando|ar)?|ahorc(?:[oó]|aron|ando|ar)?|estrangul(?:[oó]|aron|ando|ar)?|pate(?:[oó]|aron|ando|ar|adas)?|abofete(?:[oó]|ar)?|bofetada|mordi(?:[oó]|eron|endo|er)?|amenaz(?:[oó]|aron|ando|ar|as)?|sigui(?:[oó]|eron|endo)?|seguir|persigui(?:[oó]|eron|endo)?|espi(?:[oó]|ar)?|vigil(?:[oó]|ando|ar)?|llam(?:[oó]|aron|ando|ar|adas)?|mensaj(?:es|e[oó]|ear)?|texte(?:[oó]|ar)?|grit(?:[oó]|aron|ando|ar|os)?|rompi(?:[oó]|eron|endo|er)?|pistola|cuchillo|navaja|arma|matar|matarme|jal(?:[oó]|ar)? (?:el )?pelo|jalone(?:[oó]|ar)?|escupi(?:[oó]|er)?|apareci(?:[oó]|eron)?|bloque(?:[oó]|ar)?)\b|\b(?:showed up|waited outside|came to my|stood outside|stood close|threatened to|said (?:he|she|they) would|told me (?:he|she|they) would|drove by|pulled my hair|shook me|sat outside|broke into|amenaz(?:[oó]|ar)? con|dijo que (?:me )?(?:iba a|matar[ií]a)|se present(?:[oó]|aron)?|vino a mi)\b/i;

/**
 * Present-tense (-s, -es) and base forms of everyday acts, for accounts written as "he chokes me and
 * kicks me". The list above has mostly past tense and -ing forms. Accents are already stripped.
 */
const SPECIFIC_ACT_PRESENT =
  /\b(?:hit(?:s|ed|ted|ts)|punch(?:es|s|d|ed)?|punsh(?:es|s|ed)?|pun?ch(?:es|s)|kick(?:s|t|d|ed)?|kik(?:s|ed|ing|t)?|slap(?:s|t|ed|d)?|push(?:es|s|t|d)?|shove(?:s|d)?|schov(?:e|es|ed|ing)|grab(?:s)?|chok(?:es)?|chock(?:es|s)?|strangle(?:s|d)?|strang(?:el|eled|elled|ul(?:ed|ing|es)|gl(?:ed|ing|es))|trow|th?row(?:s|ed|d|n|ing)|smash(?:es)?|pin(?:s)?|spies|yell(?:s)?|scream(?:s)?|shout(?:s)?|knock(?:s)?|bang(?:s)?|slam(?:s)?|bite(?:s|d)?|bit(?:ed|es|ten)|drag(?:s)?|stab(?:s)?|scratch(?:es)?|tackle(?:s)?|elbow(?:s)?|smother(?:s)?|headbutt(?:s)?|spit(?:s|ed|ted|ting)|squeez(?:e|es|ed|ing)|pinch(?:es|ed)?|trip(?:s|ped) (?:me|her|him|us)|shake(?:s)?|shook|restrain(?:s|ed|ing)?|corner(?:s|ed)?|rape(?:s|d)?|beat(?:ed|ted))\b|\b(?:beat(?:s)? (?:me|her|him|us|them|my \w+|his \w+|her \w+|the (?:kids?|children))\b(?! down\b)|beats up|beat up|hurt(?:s)? (?:me|her|him|us|them|my \w+|his \w+|her \w+|the (?:kids?|children)) with (?:a|an|his|her|the) (?:belt|fists?|hands?|knife|gun|bat|stick|cord|rope|bottle|chair|shoe|hammer|pan|iron|cigarettes?|lighter|keys?|rock|brick|weapon|cable|wire)\b|threaten(?:s|ed|ing)? (?:me |her |him |us |them |you )?to (?:kill|hurt|hit|beat|burn|shoot|stab|strangle|choke|harm|rape|punch|slap|drown|smother|suffocate|slit|whip|poison|cut (?:me|her|him|us|them|you)\b(?! off)|cut (?:my|his|her|your|our) (?:throat|face|wrists?|hair off)|break (?:my|your|his|her|our|their) (?:neck|arms?|legs?|fingers?|nose|ribs?|jaw|back|face|bones?|hands?)|run (?:me|you|us|her|him|them) over|put (?:me|her|him|us|them|you) in the (?:hospital|ground|grave|morgue)|send (?:me|her|him|us|them|you) to the (?:hospital|morgue)|throw (?:me|her|him|us|them|you) (?:down|off|out of (?:a|the) (?:window|car))|take (?:the (?:kids|children|baby)|my (?:kids|children|son|daughter|baby|life)|our (?:kids|children)|them away))|threaten(?:s|ed)? (?:me )?with (?:a|an|his|her|the) (?:belt|fists?|hands?|knife|gun|bat|stick|cord|rope|bottle|chair|shoe|hammer|pan|iron|cigarettes?|lighter|keys?|rock|brick|weapon|cable|wire)\b|pull(?:s|ed)? (?:my|her|his) (?:hair|arm|arms|wrist|hand|hands|ear|ears|shirt|clothes|sleeve|braid|ponytail|neck)\b|pull(?:s|ed)? (?:me|her|him) by (?:the |my |his |her )?(?:hair|arm|arms|wrist|hand|hands|ear|ears|shirt|clothes|sleeve|braid|ponytail|neck)\b|pull(?:s|ed)? (?:a (?:knife|gun)|out a (?:knife|gun|weapon))|break(?:s)? (?:my|the|a|our|his|her) (?:phone|cell ?phone|door|window|windows|car|plate|plates|dish|dishes|glass|glasses|tv|television|laptop|furniture|nose|arm|wrist|leg|finger|fingers|rib|ribs|jaw|bottle|lamp|mirror|chair|table|things|stuff|keys?|computer|camera|screen|clothes|dress|shirt|jacket|papers?|photos?|documents?)\b|break(?:s)? (?:into|in|it|them|everything|things)\b|lock(?:s|ed)? (?:me|her|him|us|the (?:kids?|children)) (?:in (?:the |a |his |her |my |our )?(?:bathroom|bedroom|room|closet|basement|garage|house|car|trunk|apartment|attic|cellar|shed|kitchen|home|cage)|out of (?:the |our |my |his |her )?(?:house|home|car|apartment|room|bedroom|bathroom))\b|burn(?:s|ed)? (?:me|him|her) with (?:a |an |his |her )?(?:cigarettes?|cigars?|lighter|iron|match|matches|candle|stove|flame|fire|hot \w+)\b|burn(?:s|ed)? (?:my|the) (?:clothes|things|house|car|photos?|papers?|phone|arm|hand|skin|hair|documents?)\b|drive(?:s)? (?:by|past|up to|around my|to (?:my|the|our))\b|stalk(?:s|ed)? (?:me )?(?:at|outside|near|from|in front)\b|sw(?:ears|ore|ear) (?:to (?:kill|hurt)|he (?:will|would)|she (?:will|would))\b|twist(?:s|ed)? (?:my|her) (?:arm|wrist|hand|hair|neck|fingers?)\b|rip(?:s|ped)? (?:my|the|her) (?:shirt|clothes|dress|blouse|jacket|phone|hair|pants|coat|sleeve|papers?|photos?)\b|tore (?:my|the|her|his) (?:shirt|clothes|dress|blouse|jacket|phone|hair|pants|coat|sleeve|papers?|photos?)\b|attack(?:s|ed)? (?:me|her|him|us|my \w+) (?:with (?:a|an|his|her|the) (?:belt|fists?|hands?|knife|gun|bat|stick|cord|rope|bottle|chair|shoe|hammer|pan|iron|cigarettes?|lighter|keys?|rock|brick|weapon|cable|wire)|(?:in|at|outside) (?:the |my |our |a )?(?:parking|house|home|car|street|store|work|school|garage|kitchen|bedroom|bathroom))\b)/i;

/**
 * Spanish present and imperfect acts, on accent-stripped text. Each verb needs a clitic (me, le, ...), a
 * person after "a", or a physical object, so "me pega la tristeza" and "me golpea la realidad" stay vague.
 */
const ES_CLITIC = "(?:me|te|le|les|la|lo|los|nos)";
const ES_PERSON =
  "(?:(?:mi|mis|su|sus|tu|tus|el|la|los|las|un|una|nuestro|nuestra|nuestros|nuestras) )?(?:hij[oa]s?|nin[oa]s?|bebes?|nen[ea]s?|perr[oa]s?|gat[oa]s?|mama|papa|esposa|esposo|mujer|chic[oa]s?|menor(?:es)?|criaturas?|hermano|hermana|abuel[oa]|ella)";
const ES_PHYSICAL = "(?:(?:la|el|las|los|mi|mis|su|sus|un|una) )?(?:puertas?|pared(?:es)?|mesas?|sillas?|ventanas?|carro|coche|auto|muebles?|cosas|platos?|vasos?|botellas?|telefono|celular|vidrios?|espejo|lampara|television|tele)";
const ES_BODY =
  "(?:la (?:cara|cabeza|espalda|pierna|boca|nariz|barriga|panza|costilla|costillas|cintura)|el (?:estomago|cuerpo|rostro|pecho|brazo|cuello|piso|suelo|ojo)|las (?:costillas|piernas|manos)|los (?:brazos|ojos|pies|hombros|dientes)|mi (?:cara|cabeza|brazo|espalda)|mis (?:brazos|piernas|costillas))";
const ES_END = "(?= ?[.,;!?]| ?$)";
const ES_VIOLENT =
  "(?:golpea|golpean|golpeaba|golpeaban|empuja|empujan|empujaba|ahorca|ahorcan|ahorcaba|estrangula|estrangulan|estrangulaba|patea|patean|pateaba|muerde|muerden|mordia|escupe|escupen|escupia|sacude|sacuden|sacudia|cachetea|cachetean|cacheteaba|abofetea|abofetean|abofeteaba|jalonea|jalonean|jaloneaba|avienta|avientan|aventaba|pellizca|pellizcan|pellizcaba|patio|golpio)";
const ES_BODY_PART_HAIR = "(?:pelos?|cabellos?|brazos?|manos?|ropa|cuello|muneca|munecas|camisa|trenza|garganta|hombros?|cintura|cabeza|cara)";

const SPECIFIC_ACT_ES = new RegExp(
  [
    // golpea, empuja, patea and the like: after a clitic they need an end, or a known continuation
    `\\b${ES_CLITIC} ${ES_VIOLENT}(?:${ES_END}| (?:en|con|contra|hasta|todos|todas|cada|siempre|y|e|otra|una|varias|muy|fuerte|duro|de|del|por|sobre|encima|a|al|cuando|mientras|despues|luego|porque|si) | ${ES_BODY}\\b)`,
    // with a person after "a", no clitic: "Golpea a mi hijo"
    `\\b(?:${ES_VIOLENT}|grita|gritan|gritaba|pega|pegan|pegaba) a ${ES_PERSON}\\b`,
    // with a physical object: "patea la puerta"
    `\\b(?:patea|patean|golpea|golpean|empuja|empujan|azota|azotan|rompe|rompen|aviento|avienta|tira|tiran) ${ES_PHYSICAL}\\b(?! que\\b)`,
    // pega: not "pega la tristeza", "pega sus manas", "pega al trago"
    `\\b${ES_CLITIC} (?:pega|pegan|pegaba|pegaban)(?:${ES_END}| (?:en|con|contra|hasta|todos|todas|cada|siempre|y|por)\\b| (?:duro|fuerte)(?= ?[.,;!?]| ?$| (?:en|con|y)))`,
    `\\b${ES_CLITIC} (?:pega|pegan|pegaba|pegaban) al (?:nino|nina|bebe|nene|nena|hijo|hija|perro|gato|menor)\\b`,
    // jala, agarra
    `\\b${ES_CLITIC} (?:jala|jalan|jalaba) (?:(?:de|del|de la|de los|de las|el|la|los|las|mi|mis|su|sus) )?${ES_BODY_PART_HAIR}\\b`,
    `\\b${ES_CLITIC} (?:agarra|agarran|agarraba) (?:(?:fuerte|duro) )?(?:(?:del|de la|de los|de las|por el|por la|por los|por las) ${ES_BODY_PART_HAIR}\\b|a (?:golpes|patadas|empujones|cachetadas|trompadas|punetazos|jalones)\\b|a la fuerza\\b|con fuerza(?= ?[.,;!?]| ?$| (?:del|de la|de los|de las|por|y)))`,
    // tira, quema, rompe, encierra
    `\\b${ES_CLITIC} (?:tira|tiran|tiraba|avienta|aventaba) (?:al suelo|al piso|contra|de la cama|a la cama|por las escaleras|de las escaleras|cosas|platos|objetos|piedras)\\b`,
    `\\b${ES_CLITIC} (?:quema|queman|quemaba) (?:con (?:un |una )?(?:cigarro|cigarros|cigarrillo|cigarrillos|plancha|aceite|agua caliente|encendedor|fuego)\\b|(?:la|el|mi|su) (?:mano|piel|brazo|brazos|manos|pierna|espalda)(?= ?[.,;!?]| ?$| (?:con|a proposito|adrede|y|otra)))`,
    `\\b${ES_CLITIC} (?:rompe|rompen|rompia) (?:el|la|mi|mis|los|las|un|una|su|sus) (?:telefono|celular|puerta|ventana|carro|coche|brazo|nariz|plato|platos|television|tele|cosas|ropa|lentes|costilla|dedo|mano|muneca)\\b(?! que\\b)`,
    `\\b${ES_CLITIC} (?:encierra|encierran|encerraba) en (?:el|la|un|una) (?:cuarto|bano|casa|habitacion|carro|coche|sotano|closet)\\b(?! de (?:sus?|mis?)\\b)`,
    // grita, amenaza
    `\\b${ES_CLITIC} (?:grita|gritan|gritaba|gritaban)(?:${ES_END}| (?:que|en la (?:cara|calle|casa|noche)|en publico|enfrente|insultos|groserias|palabrotas|a diario|todo el dia|todas las|todos los|cada)\\b)`,
    `\\b${ES_CLITIC} (?:amenaza|amenazan|amenazaba) (?:de muerte|con (?:un |una |el |la )?(?:cuchillo|pistola|arma|navaja|machete|palo|cinturon|matarme|golpearme|pegarme|quitarme)|que (?:me )?va a (?:matar|golpear|pegar|hacer dano|quitar))\\b`,
    // persigue, sigue: with a place or a vehicle, or on its own
    `\\b${ES_CLITIC} (?:persigue|persiguen|perseguia|sigue|siguen|seguia)(?:${ES_END}| (?:en (?:su |el |un |mi |la )?(?:carro|coche|auto|camioneta|moto|calle|bici)|hasta|al (?:trabajo|escuela|colegio|carro|negocio|gimnasio|mercado|parque)|a (?:mi|la|el|su) (?:trabajo|casa|escuela|colegio|carro|negocio|gimnasio)|por (?:la |las )?(?:calle|calles|todas partes|todos lados)|a todas partes|todos? los dias|cada|todo el)\\b)`,
  ].join("|"),
  "i",
);

const FEAR =
  /\b(?:frighten(?:ed|ing|d)?|frigtened|afraid|scared|scarry|skared|fearful|feared|fear|terrified|terified|terrifying|terrorized|terror|intimidat(?:ed|ing|d)?|intim[ia]dat(?:ed|ing|d)?|felt threatened|was in fear|in fear|feared for|unsafe|petrified|horrified|panicked|panic|did not feel safe|didn't feel safe|felt unsafe|fearing|frightens|scares|terrifies|feel threatened|feeling threatened|(?:do|does) not feel safe|(?:don|doesn)'t feel safe|no longer feel safe|miedo|temor|asustad[oa]|aterrorizad[oa]|intimidad[oa]|amenazad[oa]|insegur[oa]|p[aá]nico|tem[ií]a por|no me sent[ií]a segur[oa]|no me siento segur[oa])\b/i;

const NON_DATE =
  /\b(?:several occasions|many times|multiple times|at least [a-z0-9]+ times|\d+ times|months before|weeks before|years before|before i filed|ongoing|over time|various dates|different dates|repeatedly|every day|all the time|for months|for years|varias ocasiones|muchas veces|varias veces|m[uú]ltiples veces|al menos \d+ veces|\d+ veces|meses antes|semanas antes|a[ñn]os antes|antes de presentar|en curso|a lo largo del tiempo|varias fechas|diferentes fechas|repetidamente|todos los d[ií]as|todo el tiempo|por meses|por a[ñn]os|desde hace meses|desde hace a[ñn]os)\b/i;

/**
 * Protected activity is about what the Respondent did: suing, filing a case,
 * reporting to the police, filming in public, or a property dispute.
 * The Petitioner calling the police or filing their own case is not the
 * Respondent's protected activity, so first-person clauses are skipped.
 */
const PROTECTED_NEUTRAL =
  /\b(?:property disputes?|boundary disputes?|filmed in public|filming in public|recording in public|disputa de propiedad|disputa de linderos|grabando en p[uú]blico|filmando en p[uú]blico)\b/i;

const PROTECTED_LEGAL =
  /\b(?:lawsuits?|sued|sues|suing|court filings?|filed (?:a |the )?(?:lawsuit|case|petition|motion|complaint|for divorce|divorce|for custody|for child support)|(?:child support|custody) (?:case|filing|petition|hearing|motion)s?|took me to court|went to court|filed in court|asked (?:the|a) (?:court|judge) for|demandas?|demand[oó]|demandando|caso de custodia|petici[oó]n de custodia|manutenci[oó]n|me llev[oó] a la corte|fue a la corte|pidi[oó] al juez)\b/i;

const PROTECTED_POLICE =
  /\b(?:called (?:the )?(?:police|cops|911)|police reports?|reported (?:me|us|it) to (?:the )?police|went to the police|made a (?:police )?report|filed a (?:police )?report|llam[oó] a la polic[ií]a|llam[oó] al 911|reporte policial|denuncia policial|me denunci[oó] a la polic[ií]a|fue a la polic[ií]a|hizo un reporte)\b/i;

const SUBJECT =
  /\b(i|we|he|she|they|respondent|yo|nosotr(?:os|as)|[eé]l|ella|ellos|ellas|demandad[oa]|his (?:lawyer|attorney|abogado)|her (?:lawyer|attorney|abogada)|their (?:lawyer|attorney))\b/gi;

const AGAINST_ME =
  /\b(?:on me|against me|about me|reported me|sued me|took me|en mi contra|contra m[ií]|sobre m[ií]|me denunci[oó]|me demand[oó])\b/i;

function nearestSubject(before: string): "first" | "third" | "none" {
  let last = "";
  for (const match of before.matchAll(SUBJECT)) last = (match[1] ?? "").toLowerCase();
  if (!last) return "none";
  return last === "i" || last === "we" ? "first" : "third";
}

function sentences(text: string): string[] {
  return text
    // No lookbehind: Safari before 16.4 cannot parse it, and this file is in the main bundle.
    .replace(/([.;!?])\s+/g, "$1\n")
    .split(/\n+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function protectedInSentence(sentence: string): boolean {
  if (PROTECTED_NEUTRAL.test(sentence)) return true;
  for (const match of sentence.matchAll(new RegExp(PROTECTED_LEGAL.source, "gi"))) {
    if (nearestSubject(sentence.slice(0, match.index ?? 0)) !== "first") return true;
  }
  for (const match of sentence.matchAll(new RegExp(PROTECTED_POLICE.source, "gi"))) {
    const subject = nearestSubject(sentence.slice(0, match.index ?? 0));
    if (subject === "third") return true;
    if (subject === "none" && AGAINST_ME.test(sentence)) return true;
  }
  return false;
}

const ACT_CUES: Record<ActType, RegExp> = {
  "attempted-harm":
    /\b(?:tried to|tryed to|atempted to|attempted to|swung|lunged|went to hit|started to hit|intent[oó] (?:de )?golpear|trat[oó] de (?:golpear|pegar|hacer da[ñn]o))\b/i,
  "threatened-harm":
    /\b(?:threats?|threatened|threatening|threatend|threatned|threating|said (?:he|she|they) would|told me (?:he|she|they) would|harm(?:ed|s|ing)?|follow(?:ed|ing|s)?|folow(?:ed|ing|s)?|kill|amenaz(?:[oó]|aron|ando|ar|as)?|dijo que (?:me )?(?:iba a|matar[ií]a)|matar(?:me)?)\b/i,
  "caused-harm":
    /\b(?:hits?|hitting|hiting|hitted|punches|punched|punching|punch|punchd|pushes|pushed|pushing|push|slaps|slapped|slapping|slap|slaped|shoves|shoved|shoving|shove|grabs|grabbed|grabbing|grab|grabed|chokes|choked|choking|choke|chocked|chocking|strangles|strangled|strangling|strangle|straggl(?:ed|ing)?|strangl(?:ed|ing)?|kicks|kicked|kicking|kick|injured|injuries|injury|injurd|bruised|bruises|bruise|hurts|hurting|hurt|threw|thrown|throwing|bled|bleeding|harm(?:ed|s|ing)?|beat|beats|beaten|beating|bit (?:me|my|him|her)|bitten|bite|bites|dragged|drag(?:ed|ing)|dragging|stabbed|stabbing|scratched|tackled|elbowed|smothered|headbutted|pulled my hair|shook me|golpe(?:[oó]|aron|ando|ar|es)?|pegu?[eéóo]|pegando|empuj(?:[oó]|aron|ando|ar|ones)?|agarr(?:[oó]|aron|ando|ar)?|ahorc(?:[oó]|aron|ando|ar)?|estrangul(?:[oó]|aron|ando|ar)?|pate(?:[oó]|aron|ando|ar|adas)?|mordi(?:[oó]|eron|endo|er)?|lastim(?:[oó]|aron|ar)?|jal[oó] (?:el )?pelo|moret[oó]n(?:es)?|sangr(?:e|ando)?)\b/i,
  "fear-of-harm":
    /\b(?:frighten(?:ed|ing|d)?|frigtened|afraid|scared|scarry|skared|fearful|feared|fear|terrified|terified|terrifying|terrorized|terror|intimidat(?:ed|ing|d)?|felt threatened|was in fear|in fear|feared for|unsafe|petrified|horrified|panicked|panic|did not feel safe|didn't feel safe|felt unsafe|fearing|frightens|scares|terrifies|feel threatened|feeling threatened|(?:do|does) not feel safe|(?:don|doesn)'t feel safe|no longer feel safe|harm(?:ed|s|ing)?|threat(?:en(?:ed|ing|s)?|end|ned)?|follow(?:ed|ing|s)?|folow(?:ed|ing|s)?|miedo|temor|asustad[oa]|aterrorizad[oa]|intimidad[oa]|amenazad[oa]|insegur[oa]|p[aá]nico|tem[ií]a por|no me sent[ií]a segur[oa]|no me siento segur[oa])\b/i,
  "forced-sex":
    /\b(?:sexual|sexuel|rapes|raped|rape|forced me|force me|molested|molesting|molest|me viol[oó]|violaci[oó]n|abuso sexual|me forz[oó])\b/i,
  stalking:
    /\b(?:follows|followed|following|follow|folow(?:ed|ing|s)?|texts|texted|texting|text|calls|called|calling|call|messages|messaged|messaging|message|mesag(?:e|ed|es|ing)|emails|emailed|emailing|email|showed up|waited|drove by|parked|watched|watching|stood close|sigi[oó]|sigui(?:[oó]|eron|endo|er)?|persigui(?:[oó]|eron|endo)?|llam(?:[oó]|aron|ando|ar|adas)?|mensaj(?:es|e[oó])?|texte[oó]|espi(?:[oó]|ar)?|vigil(?:[oó]|ando|ar)?|apareci[oó]|se present[oó]|vino a mi)\b/i,
  "sex-offense":
    /\b(?:sexual|sexuel|rapes|raped|rape|molested|molesting|molest|groomed|grooming|groom|me viol[oó]|violaci[oó]n|abuso sexual|tocamientos)\b/i,
  "animal-cruelty":
    /\b(?:animals|animal|pets|pet|dogs|dog|cats|cat|horses|horse|animal(?:es)?|mascota(?:s)?|perro(?:s)?|gato(?:s)?|caballo(?:s)?)\b/i,
  "repeated-harassment":
    /\b(?:texts|texted|texting|text|calls|called|calling|call|messages|messaged|messaging|message|mesag(?:e|ed|es|ing)|emails|emailed|emailing|email|contacts|contacted|contacting|contact|harassed|harassing|harassment|harass|harased|harrassed|harrased|follows|followed|following|follow|folow(?:ed|ing|s)?|showed up|posted|knocks|knocked|knocking|acos[oó]|hostig[oó]|llam[oó]|mensaj(?:es)?|sigui[oó])\b/i,
};

const HARM =
  /\b(?:hits?|punched|punches|punching|punch|punchd|pushed|pushes|pushing|push|slapped|slaps|slapping|slap|slaped|shoved|shoves|shoving|shove|grabbed|grabs|grabbing|grab|grabed|choked|chokes|choking|choke|chocked|chocking|strangled|strangles|strangling|strangle|straggl(?:ed|ing)?|strag(?:g)?l(?:ed|ing|es)?|kicked|kicks|kicking|kick|threw|thrown|injur(?:y|ies|ed|ing|d)|bruis(?:e|es|ed|ing)|bleed(?:ing)?|bled|afraid|fear(?:ful|ed)?|frighten(?:ed|ing|d)?|frigtened|threat(?:en(?:ed|ing|s)?|end|ned)?|unsafe|scared|scarry|skared|terrified|terified|petrified|hurts?|hurting|hurt|harm(?:ed|s|ing)?|weapons?|wepons?|guns?|knives|knife|knif|animals?|pets?|dogs?|cats?|forced|raped|rapes|rape|sexual|blocked|blocks|blocking|block|beat|beats|beaten|beating|bit (?:me|my|him|her)|bitten|bite|dragged|drag(?:ed|ing)|dragging|stabbed|scratched|tackled|elbowed|smothered|headbutted|pulled my hair|shook me|kill|golpe(?:[oó]|aron|ando|ar|es)?|pegu?[eéóo]|pegando|empuj(?:[oó]|aron|ando|ar|ones)?|agarr(?:[oó]|aron|ando|ar)?|ahorc(?:[oó]|aron|ando|ar)?|estrangul(?:[oó]|aron|ando|ar)?|pate(?:[oó]|aron|ando|ar|adas)?|mordi(?:[oó]|eron|endo|er)?|lastim(?:[oó]|aron|ar)?|herid(?:a|as)|moret[oó]n(?:es)?|sangr(?:e|ando)?|jal(?:[oó]|ar)? (?:el )?pelo|escupi(?:[oó]|er)?|miedo|temor|asustad[oa]|aterrorizad[oa]|pistola|cuchillo|navaja|arma|me viol[oó]|matar(?:me)?)\b/i;

const SECONDHAND =
  /\b(?:i was told|someone told me|i heard that|i\s+(?:did not|didn't)\s+see\s+(?:it happen|what happened|it myself|the incident)|i was not there|i wasn't there|secondhand|second-hand|hearsay|my friend told me|i found out later|(?:my|a)\s+(?:friend|neighbor|neighbour|coworker|mother|mom|father|dad|sister|brother|daughter|son|kid|child|cousin|aunt|uncle|landlord|roommate)\s+(?:told me|called me|warned me)|(?:was told|heard|learned|found out)\s+(?:by|from)\s+(?:someone|my|a|the)|i was not present|i wasn't present|i did not witness|i didn't witness|mi\s+(?:mam[aá]|madre|pap[aá]|padre|hermana|hermano|hija|hijo|vecina|vecino|amiga|amigo|compa[ñn]era|compa[ñn]ero)\s+me\s+(?:dijo|cont[oó]|avis[oó]|llam[oó]|advirti[oó])|alguien\s+me\s+(?:dijo|cont[oó]|avis[oó])|(?:me enter[eé]|supe)\s+(?:despu[eé]s|m[aá]s tarde)|no\s+(?:estuve|estaba)\s+(?:ah[ií]|all[ií]|presente)|(?:yo\s+)?no\s+(?:lo\s+)?vi\s+(?:pasar|ocurrir|suceder|lo que pas[oó]|lo que sucedi[oó]|yo mism[oa])|no\s+vi\s+(?:lo que pas[oó]|lo que sucedi[oó]|el incidente|pasar|ocurrir|suceder)|de segunda mano)\b/i;

/** Strips combining accents and curly apostrophes for robust text matching. */
function plain(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019]/g, "'");
}

export function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function wordCount(value: string): number {
  const text = value.trim().replace(/\s+/g, " ");
  if (!text) return 0;
  return text.split(" ").length;
}

function hasMonth(value: string): boolean {
  return /\b(?:jan|ene|feb|mar|apr|abr|may|jun|jul|aug|ago|sep|set|sept|oct|nov|dec|dic)[a-z]*\b/i.test(value);
}

/** Phrases that count back from the filing day, such as "yesterday" or "two weeks ago". */
const RELATIVE_DATE =
  /\b(?:yesterday|today|tonight|last night|this (?:morning|afternoon|evening)|the other day|(?:last|this past|this|earlier this)\s+(?:week|weekend|month|year|spring|summer|fall|autumn|winter|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|a few|a couple|a couple of|several|\d+)\s+(?:days?|weeks?|months?|years?)\s+ago|ayer|hoy|esta noche|anoche|antier|anteayer|el otro d[ií]a|(?:la|el|este|esta|pasad[oa])\s+(?:semana|fin de semana|mes|a[ñn]o|verano|primavera|oto[ñn]o|invierno|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)|(?:la semana|el mes|el a[ñn]o)\s+pasad[oa]|hace\s+(?:unos?|pocos?|varios?|un par de|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|\d+)\s+(?:d[ií]as?|semanas?|meses?|a[ñn]os?))\b/i;

/** A written date shape whose month or day the calendar can reject. */
const CALENDAR_SHAPE =
  /\b(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}([/.\\-])\d{1,2}\1(?:\d{2}|\d{4})|(?:jan|ene|feb|mar|apr|abr|may|jun|jul|aug|ago|sep|set|sept|oct|nov|dec|dic)[a-z]*\.?\s+(?:the\s+)?\d{1,2}(?:st|nd|rd|th)?(?:,\s*(?:de\s+)?|\s+(?:de\s+)?|\s+)(?:\d{4}|\d{2})|\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+|de\s+)?(?:jan|ene|feb|mar|apr|abr|may|jun|jul|aug|ago|sep|set|sept|oct|nov|dec|dic)[a-z]*\.?,?\s+(?:of\s+|de\s+|del\s+)?(?:\d{4}|\d{2}))\b/i;

export function classifyDate(raw: string): "missing" | "partial" | "specific" | "invalid" {
  const s = normalize(raw);
  if (!s || DATE_MISSING.has(s)) return "missing";
  if (parseIncidentDate(s)) return "specific";
  if (CALENDAR_SHAPE.test(s)) return "invalid";
  if (/\d{1,2}[/.\\-]\d{1,2}[/.\\-]\d{2,4}/.test(s)) return "specific";
  // A two-part month/day (e.g., "10/14" or "10-14") is a partial date (missing year).
  const slashMonthDay = /^\s*(\d{1,2})[/.\\-](\d{1,2})\s*$/.exec(s);
  if (slashMonthDay) {
    const m = Number(slashMonthDay[1]);
    const d = Number(slashMonthDay[2]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return "partial";
  }
  if (RELATIVE_DATE.test(s)) return "partial";
  const month = hasMonth(s);
  const day = /\b\d{1,2}\b/.test(s);
  if (month && day) return /\b(?:19|20)\d{2}\b/.test(s) ? "specific" : "partial";
  if (NON_DATE.test(s)) return "missing";
  if (month || /\b(?:19|20)\d{2}\b/.test(s)) return "partial";
  return "missing";
}

export function classifyPlace(raw: string): "missing" | "thin" | "ok" {
  const s = normalize(raw);
  if (PLACE_MISSING.has(s)) return "missing";
  if (PLACE_THIN.has(s) || GENERIC_PLACE.test(s) || s.length < 4) return "thin";
  return "ok";
}

export function hasSpecificAct(description: string): boolean {
  // Idioms are cut out first ("throws me under the bus"), and "se me pega" is not a hit.
  const text = stripIdioms(plain(description)).replace(/\bse (?:me|te|le|nos|les) pegan?\b/gi, " ");
  return SPECIFIC_ACT.test(text) || SPECIFIC_ACT_PRESENT.test(text) || SPECIFIC_ACT_ES.test(text);
}

export function hasFear(description: string): boolean {
  return FEAR.test(plain(description));
}

export function hasHarmWords(description: string): boolean {
  return HARM.test(plain(description));
}

const TIME_OF_DAY =
  /\b\d{1,2}(?::\d{2})?\s*[ap]\.?m\b|\b\d{1,2}:\d{2}\b|\b(?:noon|midnight|morning|mornin|afternoon|after noon|evening|night|midnite|overnight|dawn|dusk|sunrise|sunset|lunchtime|bedtime|o'clock|oclock|ma[ñn]ana|en la ma[ñn]ana|por la ma[ñn]ana|tarde|en la tarde|por la tarde|noche|en la noche|por la noche|mediod[ií]a|medianoche|madrugada|en la madrugada|al amanecer)\b/i;

/** True when the text already says a clock time or a part of the day. */
export function hasTimeOfDay(text: string): boolean {
  return TIME_OF_DAY.test(plain(text));
}

export function hasSecondhandCue(description: string): boolean {
  return SECONDHAND.test(plain(description));
}

export function classifyActs(
  description: string,
): "missing" | "vague" | "thin" | "ok" {
  const text = description.trim().replace(/\s+/g, " ");
  if (!text) return "missing";
  const words = text.split(/\s+/);
  const specific = hasSpecificAct(text);
  const lower = plain(text).toLowerCase();
  const vague = VAGUE_PHRASES.some((phrase) => lower.includes(phrase));
  if (specific) return "ok";
  if (words.length < 12 || (vague && words.length < 40)) return "vague";
  if (words.length >= 40) return "ok";
  return "thin";
}

export function describesAct(act: ActType, description: string): boolean {
  return ACT_CUES[act].test(plain(description));
}

export function hasProtectedActivity(text: string): boolean {
  return sentences(plain(text)).some(protectedInSentence);
}

export function incidentCounts(incident: Incident): boolean {
  return (
    wordCount(incident.description) >= 3 ||
    classifyDate(incident.date) !== "missing" ||
    classifyPlace(incident.place) !== "missing"
  );
}

function parseMonthToken(token: string): number {
  const m = token.toLowerCase();
  if (/^jan|^ene/.test(m)) return 1;
  if (/^feb/.test(m)) return 2;
  if (/^mar/.test(m)) return 3;
  if (/^apr|^abr/.test(m)) return 4;
  if (/^may/.test(m)) return 5;
  if (/^jun/.test(m)) return 6;
  if (/^jul/.test(m)) return 7;
  if (/^aug|^ago/.test(m)) return 8;
  if (/^sep|^set/.test(m)) return 9;
  if (/^oct/.test(m)) return 10;
  if (/^nov/.test(m)) return 11;
  if (/^dec|^dic/.test(m)) return 12;
  return 0;
}

/**
 * Reads a specific calendar date such as "September 12, 2026", "9/12/2026",
 * "12 de octubre de 2026", or "2026-09-12". Returns null for partial or relative dates.
 */
export function parseIncidentDate(raw: string): Date | null {
  const s = normalize(raw);
  if (!s) return null;
  const iso = /\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(s);
  if (iso) return safeDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const slash = /\b(\d{1,2})[/.\\-](\d{1,2})[/.\\-](\d{2}|\d{4})\b/.exec(s);
  if (slash) {
    const year = Number(slash[3]);
    return safeDate(year < 100 ? 2000 + year : year, Number(slash[1]), Number(slash[2]));
  }
  // Day-first: "12 de octubre de 2026", "14th of October 2026", "14 Oct 26"
  const dayFirst =
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+|de\s+)?(jan|ene|feb|mar|apr|abr|may|jun|jul|aug|ago|sep|set|sept|oct|nov|dec|dic)[a-z]*\.?,?\s+(?:of\s+|de\s+|del\s+)?(\d{4}|\d{2})\b/i.exec(
      s,
    );
  if (dayFirst) {
    const month = parseMonthToken(dayFirst[2] ?? "");
    const year = Number(dayFirst[3]);
    return safeDate(year < 100 ? 2000 + year : year, month, Number(dayFirst[1]));
  }
  // Month-first: "October 14, 2026", "October the 14th, 2026", "Oct 14, 26"
  // Note: Day and Year must be separated by space/comma so "March 2026" is not split.
  const named =
    /\b(jan|ene|feb|mar|apr|abr|may|jun|jul|aug|ago|sep|set|sept|oct|nov|dec|dic)[a-z]*\.?\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?(?:,\s*(?:de\s+)?|\s+(?:de\s+)?|\s+)(\d{4}|\d{2})\b/i.exec(
      s,
    );
  if (named) {
    const month = parseMonthToken(named[1] ?? "");
    const year = Number(named[3]);
    return safeDate(year < 100 ? 2000 + year : year, month, Number(named[2]));
  }
  return null;
}

function safeDate(year: number, month: number, day: number): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2200) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1) return null;
  return date;
}
