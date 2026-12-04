/**
 * Common figures of speech that contain an act verb ("throws me under the bus", "pushes my buttons"). They
 * are cut out of the text BEFORE any act check, so they never count as an act and never switch off the
 * generic-wording label gate. Works on accent-stripped text; the callers pass `plain(...)` or `fold(...)`.
 */
const PERSON = "(?:me|us|her|him|them|you)";
const POSS = "(?:my|our|her|his|their|your)";

const IDIOMS = new RegExp(
  [
    `thr(?:ows?|ew|own|owing) ${PERSON} under the bus`,
    "thr(?:ows?|ew|own|owing) (?:a )?(?:tantrums?|fits?|shade|parties|party|hissy fits?)",
    `push(?:es|ed|ing)? ${POSS} buttons`,
    `push(?:es|ed|ing)? ${PERSON} (?:away|aside|to (?:the )?(?:limit|edge|breaking point)|too far)`,
    "push(?:es|ed|ing)? the (?:limits?|envelope|boundaries)",
    `drag(?:s|ged|ging)? ${PERSON} (?:down|through the mud|into (?:his|her|their|the|all) (?:problems?|drama|mess|issues|lies))`,
    `(?:shak(?:es?|ing)|shook) ${POSS} (?:confidence|faith|trust|belief|world)`,
    `kick(?:s|ed|ing)? ${PERSON} (?:out of ${POSS} (?:life|lives)|to the curb)`,
    `slam(?:s|med|ming)? ${PERSON} (?:on|in|over|across) (?:social media|the news|facebook|instagram|twitter|tiktok|public)`,
    `beat(?:s|en)? ${PERSON} (?:at|to|in)\\b`,
    `beat(?:s|en)? ${PERSON} every time (?:we|i|he|she|they) (?:argue|play|talk|compete|debate)`,
    "beat(?:s|ing)? around the bush",
    "beat(?:s|ing)? the odds",
    "beat(?:s|ing)? (?:himself|herself|themselves|myself) up",
    `grab(?:s|bed|bing)? ${POSS} (?:attention|focus|interest|eyes?|heart)`,
    `bit(?:es?|ten)? ${POSS} head off`,
    "bit(?:es?|ten)? the bullet",
    `knock(?:s|ed|ing)? ${PERSON} (?:down|out)? ?(?:emotionally|mentally|financially|with (?:words|insults))`,
    "scream(?:s|ed|ing)? for (?:attention|more|power)",
    `corner(?:s|ed|ing)? ${PERSON} in (?:every|each|any|all) (?:argument|debate|discussion|conversation|fight)`,
    "break(?:s|ing)? [a-z' ]{0,40}\\b(?:emotionally|heart|spirit)\\b",
    "hit(?:s|ting)? (?:the )?(?:roof|ceiling|road|sack|gym|books|jackpot|nail|spot|rock bottom|home|wall emotionally)",
    "kick(?:s|ed|ing)? the bucket",
    `cut(?:s|ting)? ${PERSON} (?:off|out|down)\\b`,
    `pull(?:s|ed|ing)? ${POSS} hair out (?:with|from|in|over) (?:stress|worry|frustration|anger|work)`,
    `burn(?:s|ed|ing)? ${PERSON} with (?:a |an |his |her )?(?:hot )?(?:temper|tongue|words|anger|rage|insults|sarcasm)`,
    // Spanish
    "(?:me|te|le|les|nos) grita(?:n)? y (?:me|te|le|les|nos) grita(?:n)? (?:la|el|los|las)\\b",
    "(?:me|te|le|les|nos) grita(?:n)? (?:siempre |todo el tiempo )?(?:la|el|los|las|mi|su|mis|sus) [a-z]+",
    "(?:me|te|le|les|nos) (?:pega|pegan) (?:sus|su|mis|mi|el|la|los|las) (?:manas|manias|sueno|hambre|frio|calor)",
  ].join("|"),
  "gi",
);

export function stripIdioms(text: string): string {
  return text.replace(IDIOMS, " ");
}
