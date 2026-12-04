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
  /\b(?:hit|hits|hitting|hiting|hitted|punch(?:ed|ing)?|punchd|slap(?:ped|ping)?|slap(?:ed|ing)|push(?:ed|ing)?|shov(?:e|ed|ing)|grab(?:bed|bing)?|grab(?:ed|ing)|chok(?:e|ed|ing)|chock(?:ed|ing)?|strangl(?:e|ed|ing)|straggl(?:ed|ing)?|strag(?:g)?l(?:ed|ing|es)?|kick(?:ed|ing)?|thr(?:ew|ow|own)|broke|broken|smash(?:ed|ing)?|gun|knife|knif|weapon|wepon|pinned|yelled|yel(?:led|ing)?|screamed|screem(?:ed|ing)?|shouted|slammed|beat|beaten|beating|bit (?:me|my|him|her)|bitten|bite|dragged|drag(?:ed|ing)|dragging|stabbed|stabbing|scratched|tackled|elbowed|smothered|headbutted|spat|spit|kill|golpe(?:[oó]|aron|ando|ar|es)?|pegu?[eéóo]|pegando|pegar|empuj(?:[oó]|aron|ando|ar|ones)?|agarr(?:[oó]|aron|ando|ar)?|ahorc(?:[oó]|aron|ando|ar)?|estrangul(?:[oó]|aron|ando|ar)?|pate(?:[oó]|aron|ando|ar|adas)?|abofete(?:[oó]|ar)?|bofetada|mordi(?:[oó]|eron|endo|er)?|persigui(?:[oó]|eron|endo)?|grit(?:[oó]|aron|ando|ar|os)?|rompi(?:[oó]|eron|endo|er)?|pistola|cuchillo|navaja|arma|matar|matarme|jal(?:[oó]|ar)? (?:el )?pelo|jalone(?:[oó]|ar)?|escupi(?:[oó]|er)?|apareci(?:[oó]|eron)?|bloque(?:[oó]|ar)?)\b|\b(?:showed up|waited outside|came to my|stood outside|stood close|threatened to|said (?:he|she|they) would|told me (?:he|she|they) would|pulled my hair|shook me|sat outside|broke into|amenaz(?:[oó]|ar)? con|dijo que (?:me )?(?:iba a|matar[ií]a)|se present(?:[oó]|aron)?|vino a mi)\b/i;

/**
 * Present-tense (-s, -es) and base forms of everyday acts, for accounts written as "he chokes me and
 * kicks me". The list above has mostly past tense and -ing forms. Accents are already stripped.
 */
const SPECIFIC_ACT_PRESENT =
  /\b(?:hit(?:s|es|ed|ted|ts)|punch(?:es|s|d|ed)?|punsh(?:es|s|ed)?|pun?ch(?:es|s)|kick(?:s|t|d|ed)?|kik(?:s|ed|ing|t)?|slap+(?:s|t|ed|d|ing)?|push(?:es|s|t|d)?|shove(?:s|d)?|schov(?:e|es|ed|ing)|shov|shuv(?:e|es|ed|s|d)?|cokh(?:ed|es|ing|e)|strangl|grab+(?:s|es|e|ed|ing)?|chok(?:es)?|chock(?:es|s|e|ed|ing)?|grap(?:s|ped|bed)? (?:me|my|her|him|us)|choques? (?:me|my|her|him|us)|strangle(?:s|d)?|strag+l(?:e|es|ed|ing)|strang(?:el|eled|elled|ul(?:ed|ing|es)|gl(?:ed|ing|es))|trow|th?row(?:s|ed|d|n|ing)|smash(?:es)?|pin(?:s)?|yell(?:s)?|scream(?:s)?|shout(?:s)?|slam(?:s)?|bite(?:s|d)?|bit(?:ed|es|ten)|drag(?:s)?|stab(?:s)?|scratch(?:es)?|tackle(?:s)?|elbow(?:s)?|smother(?:s)?|headbutt(?:s)?|spit(?:s|ed|ted|ting)|squeez(?:e|es|ed|ing)|smack(?:s|ed|ing)?|whack(?:s|ed|ing)?|yank(?:s|ed|ing)?|hurl(?:s|ed|ing)?|puch(?:es|ed|s)?|slug(?:s|ged|ging) (?:me|her|him|us|my)|pinch(?:es|ed)?|trip(?:s|ped) (?:me|her|him|us)|shake(?:s)?|shook|restrain(?:s|ed|ing)?|corner(?:s|ed)?|rape(?:s|d)?|beat(?:ed|ted))\b|\b(?:beat(?:s)? (?:me|her|him|us|them|my \w+|his \w+|her \w+|the (?:kids?|children))\b(?! down\b)|beats up|beat up|hurt(?:s)? (?:me|her|him|us|them|my \w+|his \w+|her \w+|the (?:kids?|children)) with (?:a|an|his|her|the) (?:belt|fists?|hands?|knife|gun|bat|stick|cord|rope|bottle|chair|shoe|hammer|pan|iron|cigarettes?|lighter|keys?|rock|brick|weapon|cable|wire)\b|threaten(?:s|ed|ing)? (?:me |her |him |us |them |you )?to (?:kill|hurt|hit|beat|burn|shoot|stab|strangle|choke|harm|rape|punch|slap|drown|smother|suffocate|slit|whip|poison|cut (?:me|her|him|us|them|you)\b(?! off)|cut (?:my|his|her|your|our) (?:throat|face|wrists?|hair off)|break (?:my|your|his|her|our|their) (?:neck|arms?|legs?|fingers?|nose|ribs?|jaw|back|face|bones?|hands?)|run (?:me|you|us|her|him|them) over|put (?:me|her|him|us|them|you) in the (?:hospital|ground|grave|morgue)|send (?:me|her|him|us|them|you) to the (?:hospital|morgue)|throw (?:me|her|him|us|them|you) (?:down|off|out of (?:a|the) (?:window|car))|take (?:the (?:kids|children|baby)|my (?:kids|children|son|daughter|baby|life)|our (?:kids|children)|them away))|threaten(?:s|ed)? (?:me )?with (?:a|an|his|her|the) (?:belt|fists?|hands?|knife|gun|bat|stick|cord|rope|bottle|chair|shoe|hammer|pan|iron|cigarettes?|lighter|keys?|rock|brick|weapon|cable|wire)\b|pull(?:s|ed)? (?:my|her|his) (?:hair|arm|arms|wrist|hand|hands|ear|ears|shirt|clothes|sleeve|braid|ponytail|neck)\b|pull(?:s|ed)? (?:me|her|him) by (?:the |my |his |her )?(?:hair|arm|arms|wrist|hand|hands|ear|ears|shirt|clothes|sleeve|braid|ponytail|neck)\b|pull(?:s|ed)? (?:a (?:knife|gun)|out a (?:knife|gun|weapon))|(?:break(?:s|ing)?|broke) (?:my|the|a|our|his|her) (?:phone|cell ?phone|door|window|windows|car|plate|plates|dish|dishes|glass|glasses|tv|television|laptop|furniture|nose|arm|arms|wrist|leg|legs|finger|fingers|rib|ribs|jaw|collarbone|shoulder|bones?|skull|teeth|tooth|hand|bottle|lamp|mirror|chair|table|things|stuff|keys?|computer|camera|screen|clothes|dress|shirt|jacket|papers?|photos?|documents?)\b|break(?:s)? (?:into|in|it|them|everything|things)\b|lock(?:s|ed)? (?:me|her|him|us|the (?:kids?|children)) (?:in (?:the |a |his |her |my |our )?(?:bathroom|bedroom|room|closet|basement|garage|house|car|trunk|apartment|attic|cellar|shed|kitchen|home|cage)|out of (?:the |our |my |his |her )?(?:house|home|car|apartment|room|bedroom|bathroom))\b|burn(?:s|ed)? (?:me|him|her) with (?:a |an |his |her )?(?:cigarettes?|cigars?|lighter|iron|match|matches|candle|stove|flame|fire|hot \w+)\b|burn(?:s|ed)? (?:my|the) (?:clothes|things|house|car|photos?|papers?|phone|arm|hand|skin|hair|documents?)\b|(?:drive|drives|drove|driving) (?:(?:by|past|up to) (?:my|our|her|his|me|us|the (?:kids|children)'?s?)|around my|to (?:my|our)|(?:me|her|him|us) (?:off|into|onto|to (?:the middle of nowhere|a field|the woods))|(?:the car |his car |his truck )?(?:at|toward|towards|into) (?:me|her|him|us|my))\b|(?:drove|driving|drives) (?:recklessly|drunk|fast) with (?:me|us|the kids|the children|the baby)\b|stalk(?:s|ed)? (?:me )?(?:at|outside|near|from|in front)\b|sw(?:ears|ore|ear) (?:to (?:kill|hurt)|he (?:will|would)|she (?:will|would))\b|(?:sw(?:ears|ore|ear|earing)|curs(?:es|ed|ing)|cuss(?:es|ed|ing)) at (?:me|her|him|us|them|my|the (?:kids|children))\b|insult(?:s|ed|ing)? (?:me|her|him|us|them|my|the (?:kids|children))\b|twist(?:s|ed)? (?:my|her) (?:arm|wrist|hand|hair|neck|fingers?)\b|rip(?:s|ped)? (?:my|the|her) (?:shirt|clothes|dress|blouse|jacket|phone|hair|pants|coat|sleeve|papers?|photos?)\b|tore (?:my|the|her|his) (?:shirt|clothes|dress|blouse|jacket|phone|hair|pants|coat|sleeve|papers?|photos?)\b|attack(?:s|ed)? (?:me|her|him|us|my \w+) (?:with (?:a|an|his|her|the) (?:belt|fists?|hands?|knife|gun|bat|stick|cord|rope|bottle|chair|shoe|hammer|pan|iron|cigarettes?|lighter|keys?|rock|brick|weapon|cable|wire)|(?:in|at|outside) (?:the |my |our |a )?(?:parking|house|home|car|street|store|work|school|garage|kitchen|bedroom|bathroom))\b)/i;

/**
 * Spanish acts on accent-stripped text. A clitic (me, te, le, les, nos) plus a harm verb counts on its own, with any
 * continuation ("me pega mucho", "me pega cuando toma"); the figures of speech ("me pega la tristeza") are cut out
 * first by stripIdioms. With no clitic a harm verb needs "a" plus a person ("golpea a mi hijo"), never an object.
 * Verbs that are not harmful by themselves (tira, jala, agarra, quema, rompe, encierra, persigue) need a known object.
 */
const ES_PERSON =
  "(?:(?:mi|mis|su|sus|tu|tus|el|la|los|las|un|una|nuestro|nuestra|nuestros|nuestras) )?(?:hij[oa]s?|nin[oa]s?|bebes?|nen[ea]s?|mama|papa|esposa|esposo|mujer|chic[oa]s?|menor(?:es)?|criaturas?|hermanos?|hermanas?|abuel[oa]s?|vecin[oa]s?|amig[oa]s?|novi[oa]|suegr[oa]|prim[oa]s?|tia|tio|companer[oa]s?|senora?|persona|gente|ella|ellos|ellas)";
const ES_HARM =
  "(?:golpea|golpean|golpeaba|golpeaban|empuja|empujan|empujaba|ahorca|ahorcan|ahorcaba|estrangula|estrangulan|estrangulaba|patea|patean|pateaba|muerde|muerden|mordia|escupe|escupen|escupia|sacude|sacuden|sacudia|cachetea|cachetean|cacheteaba|abofetea|abofetean|abofeteaba|jalonea|jalonean|jaloneaba|pellizca|pellizcan|pellizcaba|patio|golpio)";
const ES_HARM_VOCAL = "(?:pega|pegan|pegaba|pegaban|grita|gritan|gritaba|gritaban)";
const ES_HAIR_ETC = "(?:pelos?|cabellos?|brazos?|manos?|ropa|cuello|muneca|munecas|camisa|trenza|garganta|hombros?|cintura|cabeza|cara)";

const ES_PARTICIPLE =
  "(?:gritado|insultado|ahogado|pegado|golpeado|empujado|pateado|cacheteado|abofeteado|jalado|jaloneado|agarrado|ahorcado|estrangulado|mordido|escupido|quemado|tirado|aventado|sacudido|lastimado|herido|violado|encerrado|apunalado|acuchillado|arrastrado|zarandeado|pellizcado|amenazado)";
const ES_PROGRESSIVE =
  "(?:pegando|golpeando|empujando|pateando|cacheteando|abofeteando|jalando|jaloneando|agarrando|ahorcando|estrangulando|mordiendo|escupiendo|quemando|tirando|aventando|sacudiendo|lastimando|amenazando|arrastrando|zarandeando|pellizcando|pegar|golpear|empujar|patear|cachetear|abofetear|jalar|jalonear|agarrar|ahorcar|estrangular|morder|escupir|quemar|tirar|aventar|sacudir|lastimar|arrastrar|matar|apunalar|violar)";
/**
 * A harm verb aimed at a named person ("Golpea a Ana"), in any capitalization ("golpea a ana", "GOLPEA A ANA"). The word
 * after "a" must not be an article, a possessive, or an infinitive, so "golpea a la puerta" and "se agarra a tomar" stay out.
 */
const ES_NAMED_PERSON =
  /\b(?:golpe\w*|golpi\w*|peg(?:a|an|o|aba|aban|aron)|pate\w*|empuj\w*|cachete\w*|abofete\w*|agarr\w*|jalone\w*|ahorc\w*|estrangul\w*|mord\w*|muerd\w*|escup\w*|quem\w*|grit(?:a|an|o|aba|aban|aron)) a (?!(?:la|el|los|las|lo|un|una|unos|unas|que|mi|mis|su|sus|tu|tus|veces|menudo|diario|gusto|mano|tiempo|todo|todos|todas|nadie|casa|solas|golpes|patadas|empujones|cachetadas|la fuerza)\b)(?![a-z]+(?:ar|er|ir)\b)[a-z]{2,}\b(?! (?:de la|del) (?:puerta|pared))/i;

const SPECIFIC_ACT_ES = new RegExp(
  [
    `\\b(?:me|te|le|les|nos|la|lo|los) ${ES_HARM}\\b`,
    `\\b(?:me|te|le|les|nos) ${ES_HARM_VOCAL}\\b`,
    // Any tense of an unambiguous harm or insult verb after a clitic: "me gritara al oido", "me casheteo", "me ahogo con
    // una almohada", "me insulta". Figures of speech ("me grita la conciencia") are cut out first by stripIdioms.
    `\\b(?:me|te|le|les|nos) (?:grit|golpe|golpi|empuj|ahorc|ahog|estrangul|pate|cachete|cashete|abofete|zarande|pellizc|apunal|acuchill|insult)\\w*`,
    // Striking furniture or a wall, and breaking things by kicking: "golpea la mesa cuando habla", "patea la silla hasta romperla".
    `\\b(?:golpea|golpean|golpeaba|golpeaban|golpeo|golpearon|azota|azotaba|azoto) (?:la|las|una|mi|su|el|los) (?:mesas?|pared(?:es)?|ventanas?|espejos?|muebles?|platos?)\\b`,
    `\\b(?:patea|patean|pateaba|pateo|patearon|golpea|golpeaba|golpeo)\\b[^.;!?]{0,40}\\bhasta (?:romper\\w*|que se romp\\w*|destroz\\w*|quebrar\\w*)`,
    // Throwing or driving something at the filer: "tiro la basura hacia mi", "aventaba platos contra mi".
    `\\b(?:tir|avent|avient|lanz|arroj)\\w*\\b(?:\\s+\\S+){0,4}?\\s+(?:hacia|contra) (?:mi|el|ella|nosotros|mis|mi cara|la cara)\\b`,
    // Compound and progressive tenses: "me ha pegado", "me habia golpeado", "me esta jalando", "me va a pegar".
    `\\b(?:me|te|le|les|nos|la|lo|los|las) (?:ha|han|habia|habian|he|has|hubiera|hubiese) (?:\\w+ )?${ES_PARTICIPLE}\\b`,
    `\\b(?:me|te|le|les|nos|la|lo|los|las) (?:esta|estan|estaba|estaban|estuvo|sigue|siguen|seguia|anda|andaba|va a|van a|iba a|iban a|quiere|queria|trato de|intento) ${ES_PROGRESSIVE}\\b`,
    `\\b(?:me|te|le|les|nos|la|lo|los|las) (?:tenia|tiene|tuvo|tenian) (?:agarrad|sujetad|amarrad|encerrad|inmovilizad|acorralad)[ao]s?\\b`,
    // Preterite and imperfect of slapping and pulling with a clitic: "me cacheteo", "me abofeteaba", "me jalo la oreja".
    `\\b(?:me|te|le|les|nos|la|lo|los|las) (?:cacheteo|cachetearon|abofeteo|abofetearon|abofeteaba|cacheteaba|jaloneo|jalonearon|pellizco|pellizcaba|sacudio|zarandeo|zarandeaba|ahorco|ahorcaba|estrangulo|estrangulaba|mordio|escupio|pateo|patearon|empujo|empujaron|golpeo|golpearon|golpio|pego|pegaron|pegaba|pegaban)\\b`,
    `\\b(?:me|te|le|les|nos) (?:jalo|jalaron|jalaba|jalaban|jala|jalan|esta jalando|estaba jalando) (?:(?:de|del|de la|de los|de las|el|la|los|las|mi|mis|su|sus) )?(?:oreja|orejas|${ES_HAIR_ETC})\\b`,
    // Yelling at a named person or pronoun: "grita a ella", "le grita a mi hija".
    `\\b(?:grita|gritan|gritaba|gritaban|grito|gritaron) a ${ES_PERSON}\\b`,
    // A harm infinitive aimed at someone: "para hacerme dano", "vendria a matarme", "amenazo con pegarme".
    `\\b(?:hacer(?:me|te|le|les|nos) dano|(?:matar|golpear|pegar|lastimar|apunalar|acuchillar|quemar|ahorcar|estrangular|herir|patear|violar|aventar|empujar|arrastrar|ahogar|tirar|insultar)(?:me|te|le|les|nos|la|lo|los|las))\\b`,
    `\\b(?:${ES_HARM}|pega|pegan|pegaba) a ${ES_PERSON}\\b`,
    `\\b(?:patea|patean|pateaba) (?:la|las|mi|su) (?:puertas?|pared(?:es)?|muebles?|sillas?|mesas?|ventanas?)\\b`,
    `\\b(?:me|te|le|les|nos) (?:tira|tiran|tiraba|tiro|tiraron|avienta|aventaba|aviento|avento|aventaron) (?:al suelo|al piso|contra|de la cama|a la cama|por las escaleras|de las escaleras|cosas|platos|objetos|piedras)\\b`,
    `\\b(?:me|te|le|les|nos) (?:dio|da|daba|dieron|dan) (?:(?:una|un|unos|unas|varios|varias|muchos|muchas) )?(?:cachetadas?|punetazos?|golpes?|patadas?|empujon(?:es)?|jalon(?:es)?|bofetadas?|manotazos?|trompadas?|codazos?|mordiscos?|palizas?|cinturonazos?|zapatazos?)\\b`,
    `\\b(?:me|te|le|les|nos) (?:tira|tiro|tiraba|tiraron) (?:del|de la|de los|de las) ${ES_HAIR_ETC}\\b`,
    `\\b(?:me|te|le|les|nos) (?:jala|jalan|jalaba) (?:(?:de|del|de la|de los|de las|el|la|los|las|mi|mis|su|sus) )?${ES_HAIR_ETC}\\b`,
    `\\b(?:me|te|le|les|nos) (?:agarra|agarran|agarraba) (?:(?:fuerte|duro) )?(?:(?:del|de la|de los|de las|por el|por la|por los|por las) ${ES_HAIR_ETC}\\b|a (?:golpes|patadas|empujones|cachetadas|trompadas|punetazos|jalones)\\b|a la fuerza\\b|con fuerza(?= ?[.,;!?]| ?$| (?:del|de la|de los|de las|por|y)))`,
    `\\b(?:me|te|le|les|nos) (?:quema|queman|quemaba|quemo|quemaron) (?:con (?:un |una )?(?:cigarro|cigarros|cigarrillo|cigarrillos|plancha|aceite|agua caliente|encendedor|fuego)\\b|(?:la|el|mi|su) (?:mano|piel|brazo|brazos|manos|pierna|espalda)(?= ?[.,;!?]| ?$| (?:con|a proposito|adrede|y|otra)))`,
    `\\b(?:me|te|le|les|nos) (?:rompe|rompen|rompia) (?:el|la|mi|mis|los|las|un|una|su|sus) (?:telefono|celular|puerta|ventana|carro|coche|brazo|nariz|plato|platos|television|tele|cosas|ropa|lentes|costilla|dedo|mano|muneca)\\b(?! que\\b)`,
    `\\b(?:me|te|le|les|nos) (?:encierra|encierran|encerraba) en (?:el|la|un|una) (?:cuarto|bano|casa|habitacion|carro|coche|sotano|closet)\\b(?! de (?:sus?|mis?)\\b)`,
    `\\b(?:me|te|le|les|nos) (?:amenaza|amenazan|amenazaba|amenazo|amenazaron) (?:de muerte|con (?:un |una |el |la )?(?:cuchillo|pistola|arma|navaja|machete|palo|cinturon|matarme|golpearme|pegarme|quitarme)|que (?:me )?va a (?:matar|golpear|pegar|hacer dano|quitar))\\b`,
    `\\b(?:me|te|le|les|nos) (?:persigue|persiguen|perseguia|sigue|siguen|seguia)(?:(?= ?[.,;!?]| ?$)| (?:en (?:su |el |un |mi |la )?(?:carro|coche|auto|camioneta|moto|calle|bici)|hasta|al (?:trabajo|escuela|colegio|carro|negocio|gimnasio|mercado|parque)|a (?:mi|la|el|su) (?:trabajo|casa|escuela|colegio|carro|negocio|gimnasio)|por (?:la |las )?(?:calle|calles|todas partes|todos lados)|a todas partes|todos? los dias|cada|todo el)\\b)`,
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

/**
 * Contact and watching verbs name an act only when they reach a person or the filer's things: "texted me 40 times",
 * "followed my car", "called my mother". Errands stay out: "followed the recipe", "called the grocery store", "texted the
 * electrician", "knocked on the front door to announce himself", "llamo a la tienda".
 */
const CONTACT_ACT =
  /\b(?:follow(?:ed|ing|s)?|folow(?:ed|ing|s)?|text(?:s|ed|ing)?|call(?:ed|ing|s)?|email(?:ed|ing|s)?|messag(?:e|ed|es|ing)|mesag(?:e|ed|es|ing)|spied|spies|spying|posted|posts|posting|tracked|tracking|tracker|watched|watches|watching|parked|knocked|knocks|knocking|banged|bangs|banging|stood|standing|waited|waiting|sat|sitting|lurked|lurking|loitered|photographed|filmed|recorded|took (?:pictures|photos|videos?)|taking (?:pictures|photos|videos?)|llam(?:o|aron|ando|aba|adas)|mensajeo|texteo|sigui(?:o|eron|endo)|espi(?:o|aba|ando)|vigil(?:o|aba|ando))\b(?:\s+[a-z']+){0,4}?\s+(?:me|us|her|him|them|myself|my|our|mine|mi|mis|nos|nuestr[oa]s?|outside|the (?:kids|children|baby)|\d+ (?:times|veces)|(?:dozens|hundreds|many|several) of times|nonstop|all night|over and over|repeatedly)\b|\b(?:me|te|le|les|nos) (?:llam\w*|mensaje\w*|texte\w*|sigui\w*|sigue|siguen|seguia|espi\w*|vigil\w*)\b|\b(?:blocked|blocks|blocking|trapped|traps)\b(?:\s+[a-z']+){0,3}?\s+(?:me|us|her|him|them|my|our|the (?:door|doorway|exit|way out|driveway|kids|children|baby))\b/i;

const VICTIM_BODY =
  "(?:face|head|mouth|nose|neck|throat|eyes?|ears?|jaw|chest|stomach|belly|back|ribs?|arms?|legs?|wrists?|hands?|fingers?|thumbs?|hair|scalp|lips?|teeth|shoulders?|knees?|feet|foot|skin|body)";

/**
 * Described conduct that is not a single act verb: force aimed at a body part ("shut the car door on my fingers",
 * "held a pillow over my face", "bent my fingers backward", "gouged my eye"), something thrown or driven at the filer
 * ("drove straight at me", "rammed his car into mine"), an injury or its result ("until I could not breathe", "the wound
 * needed stitches"), and a threat in reported words ("He said I would never see my daughter again"). A kiss, a hug, or
 * a hand held is not counted.
 */
const DESCRIBED_CONDUCT = new RegExp(
  [
    `\\b(?:on|over|under|around|against|across|onto) (?:my|her|our|the kids'?|the baby'?s) (?:\\w+ )?${VICTIM_BODY}\\b`,
    `\\b(?!(?:kiss|kissed|kisses|hug|hugged|hugs|held|holds|hold|holding|touched|touches|brushed|brushes|washed|washes|combed|combs|cut|cuts|was|is|were|are|felt|feels|has|had|his|this|its|does|says|hurts|likes|liked|loves|loved|massaged)\\b)(?:[a-z]+(?:ed|s)|bent|bit|tore|struck|stuck|stung)\\b(?: (?:both|one of|all))? (?:my|her) (?:\\w+ )?${VICTIM_BODY}\\b(?! (?:was|is|were|are|felt|feels|hurt|hurts|ached|aches))`,
    "\\b(?:thr(?:ew|ows?|owing)|hurl\\w*|toss(?:ed|es)?|drove|drives?|driving|ramm(?:ed|ing)|rams?|swung|swings?|lunged|lunges|charged|charges|aimed|aims|pointed|points|spat|spits?)\\b(?:\\s+\\S+){0,5}?\\s+(?:at|towards?) (?:me|her|him|us|my|our|the (?:kids|children|baby))\\b",
    "\\b(?:drove|drives?|driving|ramm(?:ed|ing)|rams?|crashed|crashes|smashed)\\b(?:\\s+\\S+){0,5}?\\s+into (?:me|mine|her|him|us|my (?:car|side|leg|legs|back)|our car)\\b",
    "\\b(?:came|comes|coming|ran|runs|running|lunged|went) (?:straight |right )?(?:at|after) (?:me|her|him|us)\\b",
    "\\b(?:could ?n[o']?t breathe|can ?n?[o']?t breathe|cannot breathe|unable to breathe|passed out|blacked out|lost consciousness|stitches|wound(?!\\s+up)s?|black eye|concussion|fractur\\w*|under (?:the )?water|underwater|no (?:podia|pude|puedo) respirar|me desmay\\w*|perdi el conocimiento|puntos de sutura)\\b",
    "\\b(?:said|says|told me|tells me|warned me|yelled|screamed|hissed|whispered|texted me|wrote)(?: (?:to me|at me))?(?: that)? (?:i|you|she|he|we|they|the kids|nobody|no one)(?: (?:would|will|was going to|is going to|are going to|am going to|were going to)| (?:'d|'ll))? (?:never|die|regret|pay|be sorry|end up|disappear|not (?:see|get|leave|live)|lose)\\b",
    "\\b(?:me|le|nos) (?:dijo|decia|grito|escribio|advirtio) que (?:\\w+ ){0,3}?(?:nunca|iba a (?:matar|pegar|golpear|quitar|desaparecer)|me iba a|me va a|me mataria|me arrepentiria|lo pagaria)\\b",
  ].join("|"),
  "i",
);

export function hasSpecificAct(description: string): boolean {
  // Idioms are cut out first ("throws me under the bus"), and "se me pega" is not a hit.
  const text = stripIdioms(plain(description)).replace(/\bse (?:me|te|le|nos|les) pegan?\b/gi, " ");
  return (
    SPECIFIC_ACT.test(text) ||
    SPECIFIC_ACT_PRESENT.test(text) ||
    SPECIFIC_ACT_ES.test(text) ||
    ES_NAMED_PERSON.test(text) ||
    CONTACT_ACT.test(text) ||
    DESCRIBED_CONDUCT.test(text) ||
    /\bcut(?:s|ting)? (?:me|her|him|us) off (?:the road|on the (?:road|highway))\b/i.test(text)
  );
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

/**
 * Words that label or sum up harm without saying what was done ("abusive", "was mean", "me maltrata", "stuff happened").
 * The vague-acts and thin-acts notes need one of these, so a plain account without labels is never called vague.
 */
const LABEL_TERMS =
  /\b(?:abus\w*|mean|meaner|hurt|hurts|hurting|harass\w*|bull(?:y|ied|ies|ying)|threat\w*|scar(?:e|ed|es|y)|frighten\w*|mistreat\w*|toxic|violen\w*|aggressi\w*|controll\w*|manipulat\w*|stalk\w*|attack\w*|assault\w*|bother\w*|intimidat\w*|terroriz\w*|torment\w*|bad|badly|awful|terrible|horrible|inappropriate\w*|crazy|psycho\w*|narcis\w*|evil|cruel\w*|rude|nasty|creepy|unsafe|danger\w*|afraid|fear\w*|miserable|hell|stuff|things|something|incident|situation|happened|happens|maltrat\w*|lastim\w*|dano|agresi\w*|agresiv\w*|amenaz\w*|acos\w*|asust\w*|mal|malo|mala|cosas|algo|paso|ocurrio|toxic[oa]s?|manipul\w*|control\w*|miedo|cruel|feo|fea|groser[oa]|peligros\w*|molest\w*|abusiv\w*|violent[oa])\b/i;

/**
 * A broad harm lexicon in any tense, person, or common spelling, English and Spanish. It is read without cutting
 * figures of speech: it only decides whether the vague-acts and thin-acts notes may appear, and any harm verb at all
 * keeps them away. Doubt means the account is specific.
 */
const HARM_LEXICON =
  /\b(?:gouge\w*|ramm\w*|insult\w*|(?:curs|cuss)(?:e|es|ed|ing) at|sw(?:ear|ears|ore|earing) at|ahog\w*|grit(?:a|an|o|aba|aban|ado|ando|aron|ara|ará)\b|cashet\w*|cokh\w*|shuvd|hit(?:s|ting|ted|ed|es|t)?|hiting|hites|punch\w*|punsh\w*|puch\w*|kick\w*|kik\w*|slap\w*|push\w*|shov\w*|shuv\w*|schov\w*|grab\w*|grap(?:s|ped|bed)?|gripp?ed|chok\w*|chock\w*|choque\w*|strang\w*|strag+l\w*|thr(?:ow|ew|own|ows|owing)|trow\w*|smash\w*|pin(?:s|ned|ning)|slam\w*|bit(?:e|es|ing|ten)|drag\w*|stab\w*|scratch\w*|tackl\w*|elbow\w*|smother\w*|headbutt\w*|spit\w*|spat|squeez\w*|smack\w*|whack\w*|yank\w*|hurl\w*|slug(?:s|ged|ging)?|pinch\w*|trip(?:s|ped|ping)?|shak(?:e|es|ing)|shook|restrain\w*|rap(?:e|ed|es|ing)|beat\w*|burn\w*|cut(?:s|ting)?|twist\w*|pull\w*|yank\w*|knock\w*|bang\w*|strik(?:e|es|ing)|struck|throttl\w*|suffocat\w*|drown\w*|poison\w*|shoot\w*|shot|slash\w*|stomp\w*|sock(?:s|ed)?|wrestl\w*|bruis\w*|kill\w*|murder\w*|weapon\w*|knife|knives|gun|guns|blood\w*|bled|bleed\w*|golpe\w*|golpi\w*|peg(?:a|an|o|ue|ar|aba|aban|ando|ado|aron|ara|ue)|empuj\w*|ahorc\w*|estrangul\w*|pate\w*|patad\w*|muerd\w*|mord\w*|escup\w*|sacud\w*|cachet\w*|abofet\w*|bofetad\w*|jal\w*|agarr\w*|tir(?:a|an|o|aba|aban|ar|ando|ado|aron)|avent\w*|quem\w*|romp\w*|rompi\w*|encerr\w*|apunal\w*|acuchill\w*|viol(?:o|a|aba|ar|ada|ado)|pellizc\w*|arrastr\w*|zarande\w*|punetaz\w*|cinturonaz\w*|trompad\w*|manotaz\w*|paliza\w*|cuchillo|pistola|navaja|arma|sangr\w*)\b/i;

/** True when the text names any harm verb or weapon, in any form. Used only to keep the vague notes away. */
export function mentionsHarm(description: string): boolean {
  return HARM_LEXICON.test(plain(description));
}

/** True when the text uses a label or summary word for harm. */
export function hasLabelWords(description: string): boolean {
  const lower = plain(description).toLowerCase();
  return LABEL_TERMS.test(lower) || VAGUE_PHRASES.some((phrase) => lower.includes(phrase));
}

/**
 * Fails open. A description is vague or thin only when it uses label words and names no harm verb from the broad
 * lexicon. Anything else, including a short plain account, reads as "ok": a missed vague note costs little, and a
 * false one on a real account tells a victim her account is not enough.
 */
export function classifyActs(
  description: string,
): "missing" | "vague" | "thin" | "ok" {
  const text = description.trim().replace(/\s+/g, " ");
  if (!text) return "missing";
  const words = text.split(/\s+/);
  if (hasSpecificAct(text) || mentionsHarm(text) || !hasLabelWords(text)) return "ok";
  const lower = plain(text).toLowerCase();
  const vague = VAGUE_PHRASES.some((phrase) => lower.includes(phrase));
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
