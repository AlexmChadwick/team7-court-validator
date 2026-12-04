/**
 * Figures of speech that contain an act verb ("throws me under the bus", "pushes my buttons"). Each entry matches
 * only its own figurative span, never a wider stretch of text, and a span is left alone when a physical
 * continuation follows it ("pushes me away hard and I fell", "drags me down the stairs"). The spans are cut out
 * before the act check, so a figure of speech never counts as an act and never switches off the generic-wording
 * label gate, while a real act next to one still counts ("breaks my arm and my heart").
 * Works on accent-stripped text; callers pass `plain(...)` or `fold(...)`.
 */
const PERSON = "(?:me|us|her|him|them|you)";
const POSS = "(?:my|our|her|his|their|your)";
const END = "(?=\\s*(?:$|[.,;!?])|\\s+(?:and|but|then|y|pero|because|so)\\b)";

/** The end of a sentence, for spans that read figuratively only when nothing follows them ("he pushes me away."). */
const END_SENTENCE = "(?=\\s*(?:$|[.;!?])|\\s+(?:and|but|y|pero)\\b)";

const BODY =
  "(?:face|faces|head|stomach|belly|ribs?|back|chest|body|neck|throat|arms?|legs?|ears?|nose|mouth|lips?|eyes?|jaw|wrists?|hands?|fingers?|shoulders?|hips?|knees?|skin|hair|teeth|tooth|collarbone|spine|groin|skull|cheek|forehead|cara|cabeza|oreja|orejas|brazos?|piernas?|cuello|nariz|boca|ojos?|espalda|estomago|pelo|cabello|muneca|munecas|hombros?|costillas?|garganta|labios?|dientes?)";
const INSTRUMENT =
  "(?:screwdriver|knife|knives|scissors|belt|fists?|knee|elbow|bottle|bat|stick|cord|rope|chair|shoe|boot|hammer|pan|iron|cigarettes?|lighter|keys?|rock|brick|gun|cable|wire|towel|hanger|cuchillo|tijeras|cinturon|puno|chancla|palo|botella|zapato|navaja|pistola|plancha)";

/**
 * Literal context anywhere later in the same sentence: an instrument, a body part, an injury, a fall, or force aimed at a
 * person. When any of these follow, the span is read literally and kept ("stabbed me in the back with a screwdriver",
 * "hit below the belt, right between my legs", "me jalo la oreja hasta que me sangro"). Doubt means literal.
 */
const LITERAL_REST = new RegExp(
  [
    `\\b${BODY}\\b`,
    `\\b${INSTRUMENT}\\b`,
    "\\b(?:wound|wounds|wounded|bled|bleed|bleeding|blood|bloody|bruised?|bruises|bruising|injur\\w*|stitches|hospital|emergency room|unconscious|passed out|black eye|fell|fall|falling|fallen|floor|ground|wall|stairs|steps|sangr\\w*|herid\\w*|moreton\\w*|cai|cayo|caer|suelo|piso|desmay\\w*|fuerza|patadas?|golpes?|punetazos?|romper\\w*|destroz\\w*)\\b",
    "\\buntil (?:it|they) (?:broke|breaks|cracked|cracks|shattered)\\b",
    "\\b(?:at|on|into|onto|against|toward|towards|over) (?:me|her|him|us|them|my|our|the (?:kids?|children|baby))\\b",
  ].join("|"),
  "i",
);

/** An injury or its result: read in the rest of the sentence and in the next sentence ("The wound needed stitches."). */
const INJURY =
  /\b(?:wound(?!\s+up)|wounds|wounded|bled|bleed|bleeding|blood|bloody|bruised?|bruises|bruising|injur\w*|stitches|hospital|emergency room|unconscious|passed out|black eye|broken|sangr\w*|herid\w*|moreton\w*|desmay\w*|puntos)\b/i;

/** The actor's own hand or fingers are not a victim's body part ("pinched the dough with his fingers"). */
const ACTOR_BODY = /\b(?:his|their|its) (?:own )?(?:hands?|fingers?|thumbs?|lips?|hair|mouth|teeth|eyes?|ears?|nose|face)\b/gi;

/** A new clause about something else: "beat me at checkers, and my arm was sore from work". */
const NEW_CLAUSE = /,?\s+(?:and|but|so|because|while|then|y|pero|porque)\s+(?:i|my|we|our|it|the|yo|mi|mis)\b/i;

const FIGURATIVE_NOUN =
  "(?:gripe|covid|resfriado|susto|mareo|noticia|noticias|sorpresa|emocion|crisis|conciencia|silencio|corazon|alma|mente|pasado|vida|realidad|verdad|sol|tristeza|nostalgia|bajon|sueno|hambre|frio|calor|miedo|ansiedad|depresion|rutina|soledad|culpa|memoria|gana|ganas|flojera|pereza|cansancio|sed|onda|perros|indirectas|manas|manias|higado|ideas|mundo|animo|moral|autoestima|orgullo|ego|paciencia)";
const ES_CLITIC = "(?:me|te|le|les|nos)";
const ES_VERBS =
  "(?:pego|pegaron|golpeo|golpearon|sacudio|rompio|rompieron|tiro|tiraron|quemo|jalo|agarro|empujo|grito|escupio|mordio|pateo|pega|pegan|golpea|golpean|patea|patean|escupe|escupen|sacude|sacuden|grita|gritan|empuja|empujan|muerde|muerden|abofetea|cachetea|quema|queman|jala|jalan|agarra|agarran|rompe|rompen|tira|tiran|avienta|aventan|pellizca|pellizcan|pegaba|pegaban|golpeaba|golpeaban|jalaba|agarraba|empujaba|tiraba|quemaba|rompia|sacudia|gritaba|pateaba|mordia)";

const SPANS: string[] = [
  // English: closed figurative ends
  `thr(?:ows?|ew|own|owing) ${PERSON} under the bus`,
  "thr(?:ows?|ew|own|owing) (?:a )?(?:tantrums?|fits?|shade|parties|party|hissy fits?)",
  "thr(?:ows?|ew|own|owing) (?:his|her|their) weight around",
  `push(?:es|ed|ing)? ${POSS} buttons`,
  `push(?:es|ed|ing)? ${PERSON} (?:away|aside|around)${END_SENTENCE}`,
  `push(?:es|ed|ing)? ${PERSON} (?:to (?:the )?(?:limit|edge|breaking point)|too far)${END}`,
  "push(?:es|ed|ing)? the (?:limits?|envelope|boundaries)",
  `drag(?:s|ged|ging)? ${PERSON} (?:down${END_SENTENCE}|through the mud)`,
  `drag(?:s|ged|ging)? ${PERSON} into (?:his|her|their|the|all) (?:problems?|drama|mess|issues|lies)`,
  `(?:shak(?:es?|ing)|shook) ${POSS} (?:confidence|faith|trust|belief|world)`,
  `kick(?:s|ed|ing)? ${PERSON} out of ${POSS} (?:life|lives)`,
  `kick(?:s|ed|ing)? ${PERSON} to the curb`,
  "kick(?:s|ed|ing)? up a (?:fuss|storm|stink|scene)",
  "kick(?:s|ed|ing)? the bucket",
  `slam(?:s|med|ming)? ${PERSON} (?:on|in|over|across) (?:social media|the news|facebook|instagram|twitter|tiktok|public)`,
  `beat(?:s|en)? ${PERSON} at (?:everything|anything|chess|checkers|cards|poker|pool|darts|tennis|golf|dominoes|domino|monopoly|scrabble|trivia|basketball|soccer|football|racing|video games|games?|arguing|arguments?|debates?|his own game|her own game)\\b`,
  `beat(?:s|en)? ${PERSON} (?:to (?:it|the punch|the door first)|in (?:every|any|each|an|the) (?:argument|debate|discussion|conversation|fight|game))${END}`,
  `beat(?:s|ing)? ${PERSON} up (?:emotionally|mentally|verbally|psychologically|financially)`,
  "beat(?:s|ing)? around the bush",
  "beat(?:s|ing)? the odds",
  "beat(?:s|ing)? (?:himself|herself|themselves|myself) up",
  `grab(?:s|bed|bing)? ${POSS} (?:attention|focus|interest)`,
  "grab(?:s|bed|bing)? (?:every|any|the|a) (?:chance|opportunity|excuse|moment)",
  `bit(?:es?|ten)? ${POSS} head off`,
  "bit(?:es?|ten)? the bullet",
  `knock(?:s|ed|ing)? ${PERSON} (?:down |out )?(?:emotionally|mentally|financially)`,
  `knock(?:s|ed|ing)? ${PERSON} around with (?:words|insults|threats of)`,
  "scream(?:s|ed|ing)? for (?:attention|more|power)",
  `corner(?:s|ed|ing)? ${PERSON} in (?:every|each|any|all) (?:argument|debate|discussion|conversation|fight)`,
  `(?:break|breaks|breaking|broke|broken) ${POSS} (?:heart|spirit|soul|confidence|mind|will|trust|dreams?)`,
  "(?:break|breaks|breaking|broke|broken) (?:the )?(?:law|silence|ice|rules?|promise|news)",
  "(?:break|breaks|breaking|broke|broken) the door of my heart",
  `(?:break|breaks|breaking|broke|broken) (?:my|the) [a-z]+ emotionally`,
  `stab(?:s|bed|bing)? ${PERSON} in the back`,
  "hit(?:s|ting)? below the belt",
  "hit(?:s|ting)? on (?:me|her|us|girls|women|my friends?)",
  "hit(?:s|ting)? (?:the )?(?:roof|ceiling|road|sack|gym|books|jackpot|spot|rock bottom|home)",
  `slap(?:s|ped|ping)? ${PERSON} with (?:lawsuits?|fines?|fees|charges|restraining orders?|court papers|a lawsuit)`,
  "punch(?:es|ed|ing)? above (?:his|her|their) weight",
  `chok(?:es?|ed|ing) ${PERSON} up`,
  `cut(?:s|ting)? ${PERSON} off${END}`,
  `cut(?:s|ting)? ${PERSON} off (?:from (?:my|his|her|our|the) (?:family|friends|money|support)|financially|emotionally)`,
  `pull(?:s|ed|ing)? ${POSS} (?:strings|leg)`,
  `pull(?:s|ed|ing)? ${POSS} hair out (?:with|from|in|over) (?:stress|worry|frustration|anger|work)`,
  `burn(?:s|ed|ing)? ${PERSON} with (?:a |an |his |her )?(?:hot )?(?:temper|tongue|words|anger|rage|insults|sarcasm)`,
  `twist(?:s|ed|ing)? ${POSS} (?:words|story|meaning)`,
  `rip(?:s|ped|ping)? ${POSS} heart (?:out|apart)`,
  `lock(?:s|ed|ing)? ${PERSON} out of ${POSS} (?:life|lives|heart|world)`,
  `threaten(?:s|ed|ing)? to (?:leave|go|quit|stop|walk away|divorce|move)\\b`,
  "hit(?:s|ting)? the nail on the head",
  "kick(?:s|ed|ing)? (?:himself|herself|themselves|myself)",
  "punch(?:es|ed|ing)? the clock",
  `shoot(?:s|ing)? down ${POSS} (?:ideas?|proposals?|plans?|dreams?|suggestions?)`,
  "cut(?:s|ting)? corners",
  "drag(?:s|ged|ging)? (?:his|her|their) feet",
  "hit(?:s|ting)? the snooze",
  `kill(?:s|ed|ing)? ${POSS} (?:mood|vibe|buzz|joy|appetite|motivation|confidence)`,
  "beat(?:s|ing)? the (?:traffic|system|rush|clock|heat|rap)",
  `(?:break|breaks|breaking|broke|broken) up with ${PERSON}`,
  "(?:break|breaks|breaking|broke|broken) even",
  `push(?:es|ed|ing)? ${PERSON} to (?:be|do|work|study|improve|try|succeed|become|finish|achieve|learn|grow)\\b`,
  "chok(?:es|ed|ing) up (?:when|as|at|while|with)",
  `${ES_CLITIC} (?:empuja|empujan|empujo|empujaba) a (?:seguir|ser|salir|mejorar|estudiar|trabajar|hacer|intentar|probar|avanzar|crecer|superar|buscar)\\b`,
  // Everyday and household uses of act verbs: not an act against a person unless literal context follows.
  "thr(?:ows?|ew|own|owing) (?:out |away )?(?:the |a |an |his |her |some )?(?:trash|garbage|rubbish|recycling|ball|frisbee|darts?|dice|bone|caution|party)\\b",
  "thr(?:ows?|ew|own|owing) in the towel",
  "smack(?:s|ed|ing)? (?:his|her|their) lips",
  "pinch(?:es|ed|ing)? (?:the |a |some )?(?:bread |pie |pizza |cookie )?(?:dough|crust|edges?|salt|pennies)\\b",
  "(?:break|breaks|breaking|broke) (?:an |the |two |some |a few )?eggs?\\b",
  "hit(?:s|ting)? the (?:ground running|bullseye|bull's eye|brakes|gas|lights?|button|hay|books|nail|store|stores|shops?|mall|grocery store|supermarket|market|bar|pub|beach|showers?|town|club|bank|pharmacy|trail|slopes|pool)\\b",
  // Meeting someone by chance and sending a card are not acts: "ran into me at the supermarket", "sent my sister a card".
  `(?:ran|run|runs|running|bump(?:s|ed|ing)?) into ${PERSON} (?:at|in|on|outside|near|by) (?:the|a|an|his|her|my|our)\\b`,
  `sen(?:t|ds?|ding) (?:${POSS} [a-z]+|${PERSON}) (?:a |an |some )?(?:birthday |christmas |holiday |thank[- ]you |get[- ]well )?(?:card|cards|gift|gifts|present|presents|flowers|invitation|postcard)\\b`,
  "(?:le |les )?mand(?:o|a|aba) (?:una |un |unas |unos )?(?:tarjeta|tarjetas|regalo|regalos|flores|invitacion)\\b",
  `knock(?:s|ed|ing)? ${POSS} socks off`,
  "grab(?:s|bed|bing)? (?:a |some )?(?:bite|drink|coffee|lunch|dinner|breakfast|snack|seat|taxi|cab|ride|shower)\\b",
  "(?:take|takes|took|taking) a stab at",
  `drag(?:s|ged|ging)? ${POSS} name`,
  "kick(?:s|ed|ing)? the habit",
  `sh(?:oots?|ot|ooting) ${PERSON} a (?:look|glance|smile|text|message|email|wink|dirty look)`,
  "punch(?:es|ed|ing)? holes in",
  // Drawing a picture of a weapon, never drawing one out: "drew a knife as I tried to leave" stays an act.
  "dr(?:ew|aws?|awing) (?:a |an )?(?:picture|sketch|drawing|cartoon) of (?:a |an )?(?:knife|gun|weapon)\\b",
  "dr(?:ew|aws?|awing) (?:a |an )?(?:knife|gun|weapon) (?:in|on) (?:his|her|a|the|my|their) (?:notebook|paper|sketchbook|sketch ?pad|drawing|picture|book|pad|homework|whiteboard|chalkboard)\\b",
  "dr(?:ove|ives?|iving) (?:to|into) (?:the )?(?:laundromat|store|grocery store|gym|bank|office|airport|mall|gas station|pharmacy|market)\\b",
  "pate(?:a|o|aba|an) (?:la|mi|su|una|el) (?:silla|mesa|pelota|balon|caja|bola)\\b(?: (?:para|bajo|con los|con sus|en el))?",
  "golpe(?:a|o|aba|an|aron) (?:a )?la puerta\\b",
  "peg(?:a|o|aba|an|aron) (?:a la pared |en la pared )?(?:un|el|una|los|las|unos) (?:cartel|carteles|poster|afiche|anuncio|foto|fotos|papel|nota|aviso|letrero|calcomania|sticker)\\b",
  "peg(?:a|o|aba|an|aron) (?:a|en) la pared (?:un|el|una|los|las|unos)\\b",
  "(?:un|el|los|unos|del|un fuerte|un gran) gritos?\\b",
  // Spanish
  `${ES_CLITIC} ${ES_VERBS}(?: (?:duro|fuerte|siempre|mucho|de nuevo|otra vez|todo el tiempo|y me ${ES_VERBS}))? (?:(?:el|la|los|las|mi|mis|su|sus|un|una) )?${FIGURATIVE_NOUN}\\b`,
  `(?:le|les) grita(?:n)? (?:a|al) (?:la |el )?(?:tele|television|perro|gato|pantalla|radio|arbitro|celular|telefono)\\b`,
  `${ES_CLITIC} (?:pega|pegan) (?:sus|su|mis|mi) (?:manas|manias)`,
  `${ES_CLITIC} (?:pega|pegan) (?:al|a la|a los|a las) (?:trago|alcohol|vino|licor|vicio|cigarro|cigarrillo|porro|juego|mate|azucar|bebida|botella|droga|drogas|cerveza|cervezas|fiesta|fiestas)\\b`,
];

const IDIOMS = new RegExp(`(?:${SPANS.join("|")})`, "gi");

export function stripIdioms(text: string): string {
  return text.replace(IDIOMS, (span: string, ...rest: unknown[]) => {
    const offset = rest[rest.length - 2] as number;
    const after = text.slice(offset + span.length);
    const [sentenceRest = "", nextSentence = ""] = after.split(/[.;!?]/, 2);
    const clause = sentenceRest.split(NEW_CLAUSE, 1)[0] ?? "";
    // Literal context in the same clause keeps the span, with the actor's own hands left out; an injury anywhere later
    // in the sentence or in the next sentence keeps it too ("stabbed me in the back. The wound needed stitches.").
    if (LITERAL_REST.test(clause.replace(ACTOR_BODY, " "))) return span;
    if (INJURY.test(`${sentenceRest} ${nextSentence}`)) return span;
    return " ";
  });
}
