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

/** What follows a span when the words are literal: a body part, a surface, a place, force, or a fall. */
const PHYSICAL_AFTER = new RegExp(
  [
    "^\\s*(?:in|on|across|against|into|onto|to|at|down|up|through|off|by|from) (?:the |my |his |her |a |our )?(?:face|head|stomach|ribs|back|chest|body|wall|walls|floor|ground|door|hallway|stairs|kitchen|room|pulp|bone|bed|couch|table|street|car|road|balcony|edge|hair|arm|arms|neck|leg|legs|home|night|front)\\b",
    "^\\s*(?:hard|until|and i (?:fell|hit|got|was)|with (?:a |an |his |her |the )?(?:belt|fists?|bottle|bat|stick|knife|hand|hands|cord|chair)|in front of)\\b",
  ].join("|"),
  "i",
);

const FIGURATIVE_NOUN =
  "(?:gripe|covid|resfriado|susto|mareo|noticia|noticias|sorpresa|emocion|crisis|conciencia|silencio|corazon|alma|mente|pasado|vida|realidad|verdad|sol|tristeza|nostalgia|bajon|sueno|hambre|frio|calor|miedo|ansiedad|depresion|rutina|soledad|culpa|memoria|gana|ganas|flojera|pereza|cansancio|sed|onda|perros|indirectas|manas|manias|higado|oreja|ideas|mundo|animo|moral|autoestima|orgullo|ego|paciencia)";
const ES_CLITIC = "(?:me|te|le|les|nos)";
const ES_VERBS =
  "(?:pego|pegaron|golpeo|golpearon|sacudio|rompio|rompieron|tiro|tiraron|quemo|jalo|agarro|empujo|grito|escupio|mordio|pateo|pega|pegan|golpea|golpean|patea|patean|escupe|escupen|sacude|sacuden|grita|gritan|empuja|empujan|muerde|muerden|abofetea|cachetea|quema|queman|jala|jalan|agarra|agarran|rompe|rompen|tira|tiran|avienta|aventan|pellizca|pellizcan)";

const SPANS: string[] = [
  // English: closed figurative ends
  `thr(?:ows?|ew|own|owing) ${PERSON} under the bus`,
  "thr(?:ows?|ew|own|owing) (?:a )?(?:tantrums?|fits?|shade|parties|party|hissy fits?)",
  "thr(?:ows?|ew|own|owing) (?:his|her|their) weight around",
  `push(?:es|ed|ing)? ${POSS} buttons`,
  `push(?:es|ed|ing)? ${PERSON} (?:away|aside|around)${END}`,
  `push(?:es|ed|ing)? ${PERSON} (?:to (?:the )?(?:limit|edge|breaking point)|too far)${END}`,
  "push(?:es|ed|ing)? the (?:limits?|envelope|boundaries)",
  `drag(?:s|ged|ging)? ${PERSON} (?:down|through the mud)${END}`,
  `drag(?:s|ged|ging)? ${PERSON} into (?:his|her|their|the|all) (?:problems?|drama|mess|issues|lies)`,
  `(?:shak(?:es?|ing)|shook) ${POSS} (?:confidence|faith|trust|belief|world)`,
  `kick(?:s|ed|ing)? ${PERSON} out of ${POSS} (?:life|lives)`,
  `kick(?:s|ed|ing)? ${PERSON} to the curb`,
  "kick(?:s|ed|ing)? up a (?:fuss|storm|stink|scene)",
  "kick(?:s|ed|ing)? the bucket",
  `slam(?:s|med|ming)? ${PERSON} (?:on|in|over|across) (?:social media|the news|facebook|instagram|twitter|tiktok|public)`,
  `beat(?:s|en)? ${PERSON} (?:at (?:everything|anything|chess|cards|games?|arguing|arguments?|debates?|his own game|her own game)|to (?:it|the punch|the door first)|in (?:every|any|each|an|the) (?:argument|debate|discussion|conversation|fight|game))${END}`,
  `beat(?:s|en)? ${PERSON} every time (?:we|i|he|she|they) (?:argue|play|talk|compete|debate)`,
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
  `push(?:es|ed|ing)? ${PERSON} to (?:be|do|work|study|improve|try|succeed|get|go|keep|become|finish|achieve|learn|grow|have|take)\\b`,
  "chok(?:es|ed|ing) up (?:when|as|at|while|with)",
  `${ES_CLITIC} (?:empuja|empujan|empujo|empujaba) a (?:seguir|ser|salir|mejorar|estudiar|trabajar|hacer|intentar|probar|avanzar|crecer|superar|buscar)\\b`,
  // Spanish
  `${ES_CLITIC} ${ES_VERBS}(?: (?:duro|fuerte|siempre|mucho|de nuevo|otra vez|todo el tiempo|y me ${ES_VERBS}))? (?:(?:el|la|los|las|mi|mis|su|sus|un|una) )?${FIGURATIVE_NOUN}\\b`,
  `${ES_CLITIC} pega (?:duro|fuerte)${END}`,
  `(?:le|les) grita(?:n)? (?:a|al) (?:la |el )?(?:tele|television|perro|gato|pantalla|radio|arbitro|celular|telefono)\\b`,
  `${ES_CLITIC} (?:pega|pegan) (?:sus|su|mis|mi) (?:manas|manias)`,
  `${ES_CLITIC} (?:pega|pegan) (?:al|a la|a los|a las) (?:trago|alcohol|vino|licor|vicio|cigarro|cigarrillo|porro|juego|mate|azucar|bebida|botella|droga|drogas|cerveza|cervezas|fiesta|fiestas)\\b`,
];

const IDIOMS = new RegExp(`(?:${SPANS.join("|")})`, "gi");

export function stripIdioms(text: string): string {
  return text.replace(IDIOMS, (span: string, ...rest: unknown[]) => {
    const offset = rest[rest.length - 2] as number;
    const after = text.slice(offset + span.length);
    return PHYSICAL_AFTER.test(after) ? span : " ";
  });
}
