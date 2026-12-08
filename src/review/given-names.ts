// Curated from common SSA and INE given names, with Mexican names, spelling
// variants, and nicknames relevant to incident descriptions. Entries are folded.
// SSA: https://www.ssa.gov/oact/babynames/decades/
// INE: https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736177009&menu=resultados
// Leave out ordinary words such as will, hope, rose, may, mark, bill, art, joy,
// grace, faith, sky, rich, frank, paz, luz, sol, rosa and angel. Leave out jesus
// because Jesús can be an exclamation. Keep guadalupe and rosario. In this
// context lowercase rosario is worth checking even though it can mean rosary.
const US = `
  aaron abby abigail abraham adam adrian adriana aidan aiden alan alana albert alec alex alexa alexander
  alexandra alexis alice alicia alison allison alvin alyssa amanda amelia amy andrea andrew angela
  angelica angie ann anna annabelle anne annette annie anthony ariana ariel ashleigh ashley aubrey audrey
  austin avery barbara beatrice ben benjamin bernard beth bethany betty beverly billy bob bobby brad
  bradley brandon brenda brendan brian briana brianna brittany brody bryan byron caitlin caleb cameron
  candace carl carla caroline carolyn carrie carter cassandra cassidy catherine cecilia celeste chad
  charles charlie charlotte chelsea cheryl chloe chris christa christian christina christine christopher
  claire clarence claudia clifford cody cole colin connor corey corrine courtney craig curtis cynthia
  dakota dale dan dana daniel danielle danny daphne darnell darren darryl dave david debbie
  deborah denise dennis derek desmond diana diane dominic donald doris dorothy doug douglas
  dwayne dylan eddie edgar edith edward edwin eileen elaine eleanor eli elijah elisa elizabeth
  ellen elliot emily emma eric erica erik erin ethan eugene eva evan evelyn everett felicia fernando
  fiona florence francis fred frederick gabriel gabrielle gary gavin geoffrey george gerald
  gerard gina gloria gordon greg gregory hannah harold harriet harry heather heidi helen henry
  howard ian irene isaac isabel isabella isaiah ivan jack jackie jacob jacqueline jake
  jaden jamal james jamie jane janet janice jared jason jaylen jeanette jeff jeffrey jennifer jeremy
  jerry jesse jessica jill jim jimmy jo joan joanna jocelyn joe joel john johnny jon jonathan jordan
  joseph josh joshua josiah judith judy julia julian julie justin kaitlyn karen karl karla kate
  katelyn katherine kathleen kathryn kathy katie katrina kayla keith kelly kelsey kendra kenneth
  kenny kevin kimberly kristen kristin kristina kyle kylie larry laura lauren lawrence leah lenny
  leon leonard leslie liam lillian linda lindsay lisa lloyd logan loretta lori louis louise
  lucas lucy lydia mackenzie madeline madison mallory mandy marcia margaret maria mariah marie
  marissa marlene marsha martha martin mary matt matthew maureen megan meghan melanie melissa
  michael michelle miguel mike mildred miranda monica morgan nancy naomi natalie nathan nathaniel
  neil nicholas nick nicole nina noah nolan oliver olivia oscar owen pamela patrick patricia
  paul paula peter philip phillip preston rachel ralph randall raymond rebecca regina
  renee ricardo richard rick riley robert rodney roger ron ronald rosanne roy russell ruth
  ryan sabrina samantha samuel sandra sara sarah sean sebastian seth shaniqua shannon sharon
  shaun shawn sheila shirley silas simon sofia sophia sophie stacey stacy stephanie
  stephen steve steven susan suzanne tabitha tamara tammy tanya tara taylor teresa terry theodore
  thomas tiffany tim timothy tina todd tom tony tracy travis trevor tristan troy tyler tyrone
  valerie vanessa veronica vernon victoria vincent virginia vivian walter wendy wesley william
  wyatt yolanda zachary zoe
`;

const SPANISH = `
  abel abelardo abigail adalberto adela adelaida adelina adolfo adrian adriana agustin aida aitana
  aitor alberto alejandra alejandro alejo alfonso alfredo alicia alina alonso alvaro amalia
  amanda amparo ana anabel anahi anais andrea andres angela angelica anibal antonia antonio
  araceli ariadna ariel arlette armando arnoldo arturo asuncion azucena barbara beatriz
  belen benedicta benito benjamin bernabe bernarda bernardo berto beto braulio brenda bruno
  camila camilo carina carla carlos carmela carmen carmelo carolina casandra catalina
  cayetano cecilia celia celina cesar chema chuy cirilo claudia claudio
  cristian cristina cristobal damian daniel daniela dario david debora delia diego
  dionisio dominica dorotea dylan edgar edith eduardo efren elena elias elisa
  elizabeth eloy elsa elvira emilia emiliano emilio emma enrique erendira erica erick ernesto
  esteban estela esther eugenia eugenio eva evangelina ezequiel fabian fabiola
  facundo fatima federico felipe fernanda fernando fidel filomena florencia florentino francisca
  francisco gabriel gabriela gael genaro gerardo gisela gloria gonzalo graciela gregoria
  gregorio guadalupe guillermo gustavo hector helena heriberto hernando hilario homero horacio hugo
  ignacia ignacio iliana imanol inaki ines inigo irene irma isaac isabel isabela isidro itzel ivan
  jacinta jacinto jaime jairo javier jeronimo joaquin joel jonatan jorge jose josefa josefina
  josue juan juana juanita judith julia julian juliana julio karen karina karla katia kevin laura
  laurencio leandro leire leonor leonardo leticia lety lidia liliana lola lorena lorenzo lourdes
  lucia luciana luciano lucio luisa luis lupita macarena magdalena maite manuela manuel marcela
  marcelo marcia maria maribel maricela mariela mariluz mario marisol maritza
  marlen marta martin martina mateo matias matilde mauricio maxima maximiliano melania mercedes
  miguel mireia miriam monica nacho nadia naira natalia nicolas noe noelia norberto
  obed octavio odalys ofelia olga olivia omar orlando oscar osvaldo otavio pablo patricia
  paula pedro pepe priscila rafael ramiro ramon raquel raul rebeca regina remigio renata
  rene ricardo rigoberto roberto rocio rodolfo rodrigo rogelio roldan rosaura rosalia rosario
  ruben sabina sagrario samanta samuel sandra santiago sara saul sebastian sergio
  silvana silvia simon sofi sofia sonia susana tania tatiana teo teresa
  timoteo trinidad ursula valentin valentina valeria vanesa veronica vicente victor
  victoria virginia ximena yael yamileth yanet yaretzi yeray yesenia yolanda
  youssef yuliana zaira zenaida zoila
`;

export const GIVEN_NAMES: ReadonlySet<string> = new Set(`${US} ${SPANISH}`.trim().split(/\s+/u));
