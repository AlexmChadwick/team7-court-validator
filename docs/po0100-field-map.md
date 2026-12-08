# PO-0100 field map

Generated from `src/form/po0100-layout.ts` and `src/form/po0100-catalog.ts` by `src/form/field-map.ts`.
Run `UPDATE_FIELD_MAP=1 npx vitest run src/form/field-map.test.ts` after changing either one.

The official blank PO-0100 (rev. 07/2026, `test/fixtures/po0100/po0100-blank.pdf`) has no AcroForm fields.
It is a flat PDF exported from Word. So this app adds its own named fields on top of the printed blank
lines and check lines (positions measured by `scripts/measure-po0100.mjs`), fills them, and leaves the
printed text of the form untouched. Answers that do not fit go on attachment pages added after page 8.

Fields: 184. Filled by a guided-form question: 180. Left blank on purpose, with a reason: 4.
Printed parts with no field, each with a reason: 4.

Page numbers count from 1. A name ending in `Line2`, `Line3`, and so on continues the line group named before it;
the filler wraps one answer across the group.

| Field name | Kind | Page | On the paper form | Filled by (step: question) |
| --- | --- | --- | --- | --- |
| `CourtName` | text | 1 | Caption: IN THE ____ COURT | 1. Which county's court will get it?: Name of the court |
| `CourtNumber` | text | 1 | Caption: the short blank after COURT | Not asked. Left blank on purpose for the court. PO-0102 (p. 8, item 5a) asks the filer to fill in only the county and the court name in the caption. The field stays fillable in the PDF. |
| `CourtDivision` | text | 1 | Caption: (____ DIVISION | Not asked. Left blank on purpose for the court. PO-0102 (p. 8, item 5a) asks the filer to fill in only the county and the court name in the caption. The field stays fillable in the PDF. |
| `CourtRoom` | text | 1 | Caption: ROOM ____) | Not asked. Left blank on purpose for the court. PO-0102 (p. 8, item 5a) asks the filer to fill in only the county and the court name in the caption. The field stays fillable in the PDF. |
| `County` | text | 1 | Caption: COUNTY OF ____ | 1. Which county's court will get it?: Which county's court will get your petition? |
| `CaseNumber` | text | 1 | Caption: CASE NO. ____ | Not asked. Left blank on purpose for the court. PO-0102 (p. 8, item 5a) asks the filer to fill in only the county and the court name in the caption. The field stays fillable in the PDF. |
| `PetitionerName` | text | 1 | Caption: ____, Petitioner (Your Name) | 2. You and the respondent: Your full name |
| `RespondentName` | text | 1 | Caption: ____, Respondent (Person to be Restrained) | 2. You and the respondent: The respondent's full legal name |
| `GroundDomestic` | check line | 1 | Paragraph 1.a: I am or have been a victim of domestic or family violence | 3. Why are you asking for protection?: I am asking for protection for myself because (check all that apply) |
| `GroundSexOffense` | check line | 1 | Paragraph 1.b: I am or have been a victim of a sex offense | 3. Why are you asking for protection?: I am asking for protection for myself because (check all that apply) |
| `GroundStalking` | check line | 1 | Paragraph 1.c: I am or have been a victim of stalking | 3. Why are you asking for protection?: I am asking for protection for myself because (check all that apply) |
| `GroundHarassment` | check line | 1 | Paragraph 1.d: I am or have been a victim of repeated acts of harassment | 3. Why are you asking for protection?: I am asking for protection for myself because (check all that apply) |
| `RelSpouse` | check line | 1 | Paragraph 2.a: the Respondent is my spouse | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelFormerSpouse` | check line | 1 | Paragraph 2.a: the Respondent used to be my spouse | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelResided` | check line | 1 | Paragraph 2.a: the Respondent and I resided together in an intimate relationship | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelChild` | check line | 1 | Paragraph 2.a: the Respondent and I have a child in common | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelDating` | check line | 1 | Paragraph 2.a: the Respondent and I are dating, or have dated, each other | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelSexual` | check line | 1 | Paragraph 2.a: the Respondent and I are, or have been, engaged in a sexual relationship | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelBlood` | check line | 1 | Paragraph 2.a: the Respondent and I are related by blood or adoption | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelationshipDetail` | text | 1 | Paragraph 2.a, blood or adoption line: The Respondent is my ____ | 4. How do you know the respondent?: The respondent is my (for example, brother) |
| `RelMarriage` | check line | 1 | Paragraph 2.a: the Respondent and I are, or used to be, related by marriage | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelationshipDetailMarriage` | text | 1 | Paragraph 2.a, marriage line: The Respondent is my ____ | 4. How do you know the respondent?: The respondent is my (for example, brother) |
| `RelGuardian` | check line | 1 | Paragraph 2.a: the Respondent is, or used to be, my guardian | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelWard` | check line | 1 | Paragraph 2.a: the Respondent is, or used to be, my ward | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelCustodian` | check line | 1 | Paragraph 2.a: the Respondent is, or used to be, my custodian | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelFoster` | check line | 1 | Paragraph 2.a: the Respondent is, or used to be, my foster parent | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelMinorChild` | check line | 1 | Paragraph 2.a: I am a minor child of a person in one of the types of relationships described above | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelAdopted` | check line | 2 | Paragraph 2.a: I have adopted the child of the respondent | 4. How do you know the respondent?: The respondent's relationship to me (pick one) |
| `RelLifetimeOffense` | check line | 2 | Paragraph 2.a: I am the victim of a sex or violent offense committed by the Respondent (lifetime registration line) | 4. How do you know the respondent?: The respondent was convicted of a sex or violent offense against me and must register for life |
| `OffenseCauseNumber` | text | 2 | Paragraph 2.a, lifetime line: in cause number ____ | 4. How do you know the respondent?: Cause number of that criminal case |
| `OffenseCourt` | text | 2 | Paragraph 2.a, lifetime line: of the ____ Court | 4. How do you know the respondent?: Court that decided it |
| `OffenseState` | text | 2 | Paragraph 2.a, lifetime line: in the state of ____ | 4. How do you know the respondent?: State |
| `OffenseConvictionDate` | text | 2 | Paragraph 2.a, lifetime line: The date of conviction was ____ | 4. How do you know the respondent?: Date of conviction |
| `NotFamilyStalking` | check line | 2 | Paragraph 2.b: the Respondent has committed stalking against me | 4. How do you know the respondent?: If not family or household: which line fits best (pick one) |
| `NotFamilySexOffense` | check line | 2 | Paragraph 2.c: the Respondent has committed a sex offense against me | 4. How do you know the respondent?: If not family or household: which line fits best (pick one) |
| `NotFamilyHarassment` | check line | 2 | Paragraph 2.d: the Respondent has committed repeated acts of harassment against me | 4. How do you know the respondent?: If not family or household: which line fits best (pick one) |
| `RespondentAge` | text | 2 | Paragraph 3: How old is the Respondent? ____ years old | 2. You and the respondent: How old is the respondent, in years? |
| `Case1Name` | text | 2 | Paragraph 4, case row 1: Case Name | 5. Other court cases and school: Case 1: Case name |
| `Case1Number` | text | 2 | Paragraph 4, case row 1: Case Number | 5. Other court cases and school: Case 1: Case number |
| `Case1CountyState` | text | 2 | Paragraph 4, case row 1: County & State | 5. Other court cases and school: Case 1: County and state |
| `Case2Name` | text | 2 | Paragraph 4, case row 2: Case Name | 5. Other court cases and school: Case 2: Case name |
| `Case2Number` | text | 2 | Paragraph 4, case row 2: Case Number | 5. Other court cases and school: Case 2: Case number |
| `Case2CountyState` | text | 2 | Paragraph 4, case row 2: County & State | 5. Other court cases and school: Case 2: County and state |
| `Case3Name` | text | 2 | Paragraph 4, case row 3: Case Name | 5. Other court cases and school: Case 3: Case name |
| `Case3Number` | text | 2 | Paragraph 4, case row 3: Case Number | 5. Other court cases and school: Case 3: Case number |
| `Case3CountyState` | text | 2 | Paragraph 4, case row 3: County & State | 5. Other court cases and school: Case 3: County and state |
| `Case4Name` | text | 2 | Paragraph 4, case row 4: Case Name | 5. Other court cases and school: Case 4: Case name |
| `Case4Number` | text | 2 | Paragraph 4, case row 4: Case Number | 5. Other court cases and school: Case 4: Case number |
| `Case4CountyState` | text | 2 | Paragraph 4, case row 4: County & State | 5. Other court cases and school: Case 4: County and state |
| `Case5Name` | text | 2 | Paragraph 4, case row 5: Case Name | 5. Other court cases and school: Case 5: Case name |
| `Case5Number` | text | 2 | Paragraph 4, case row 5: Case Number | 5. Other court cases and school: Case 5: Case number |
| `Case5CountyState` | text | 2 | Paragraph 4, case row 5: County & State | 5. Other court cases and school: Case 5: County and state |
| `CasesAttachment4a` | check line | 2 | Paragraph 4: ____ Continued on Attachment 4a | 5. Other court cases and school: Checked for you when you list more than 5 cases; the extra cases go on an attached page |
| `SchoolName` | text | 2 | Paragraph 4: the school and school corporation, if you attend the same school | 5. Other court cases and school: School and school corporation |
| `VenueRespondent` | check line | 2 | Paragraph 5.a: the Respondent lives in this county | 1. Which county's court will get it?: This county is the right one because (check all that apply) |
| `VenueAct` | check line | 2 | Paragraph 5.b: the incident(s) happened in this county | 1. Which county's court will get it?: This county is the right one because (check all that apply) |
| `VenuePetitioner` | check line | 2 | Paragraph 5.c: I live in this county | 1. Which county's court will get it?: This county is the right one because (check all that apply) |
| `PublicAddress` | text | 3 | Paragraph 6: public mailing address, line 1 | 6. Your public mailing address: Mailing address, line 1 |
| `PublicAddressLine2` | text | 3 | Paragraph 6: public mailing address, line 2 | 6. Your public mailing address: Mailing address, line 2 |
| `ActAttemptedHarm` | check line | 3 | Paragraph 7: the Respondent attempted to cause physical harm to me | 7. What has the respondent done?: The respondent has (check all that apply) |
| `ActThreatenedHarm` | check line | 3 | Paragraph 7: the Respondent threatened to cause physical harm to me | 7. What has the respondent done?: The respondent has (check all that apply) |
| `ActCausedHarm` | check line | 3 | Paragraph 7: the Respondent did cause physical harm to me | 7. What has the respondent done?: The respondent has (check all that apply) |
| `ActFear` | check line | 3 | Paragraph 7: the Respondent placed me in fear of physical harm | 7. What has the respondent done?: The respondent has (check all that apply) |
| `ActForcedSex` | check line | 3 | Paragraph 7: the Respondent caused me to involuntarily engage in sexual activity by force, threat of force, or duress | 7. What has the respondent done?: The respondent has (check all that apply) |
| `ActStalking` | check line | 3 | Paragraph 7: the Respondent committed stalking against me | 7. What has the respondent done?: The respondent has (check all that apply) |
| `ActSexOffense` | check line | 3 | Paragraph 7: the Respondent committed a sex offense against me | 7. What has the respondent done?: The respondent has (check all that apply) |
| `ActAnimal` | check line | 3 | Paragraph 7: the Respondent committed an act of animal cruelty | 7. What has the respondent done?: The respondent has (check all that apply) |
| `ActHarassment` | check line | 3 | Paragraph 7: the Respondent committed repeated acts of harassment against me | 7. What has the respondent done?: The respondent has (check all that apply) |
| `Inc1Date` | text | 3 | Paragraph 8, Incident #1: Date of Incident | 8. What happened?: Incident 1: Date |
| `Inc1Time` | text | 3 | Paragraph 8, Incident #1: Date of Incident (time of day, written after the date) | 8. What happened?: Incident 1: Time of day |
| `Inc1Place` | text | 3 | Paragraph 8, Incident #1: Place of Incident | 8. What happened?: Incident 1: Place |
| `Inc1What` | text | 3 | Paragraph 8, Incident #1: Description of Incident (line 1) | 8. What happened?: Incident 1: What happened |
| `Inc1WhatLine2` | text | 3 | Paragraph 8, Incident #1: Description of Incident (line 2) | 8. What happened?: Incident 1: What happened (continues) |
| `Inc1WhatLine3` | text | 3 | Paragraph 8, Incident #1: Description of Incident (line 3) | 8. What happened?: Incident 1: What happened (continues) |
| `Inc1People` | text | 3 | Paragraph 8, Incident #1: names of all of the people who were present (line 1) | 8. What happened?: Incident 1: Who was there |
| `Inc1PeopleLine2` | text | 3 | Paragraph 8, Incident #1: names of all of the people who were present (line 2) | 8. What happened?: Incident 1: Who was there (continues) |
| `Inc2Date` | text | 3 | Paragraph 8, Incident #2: Date of Incident | 8. What happened?: Incident 2: Date |
| `Inc2Time` | text | 3 | Paragraph 8, Incident #2: Date of Incident (time of day, written after the date) | 8. What happened?: Incident 2: Time of day |
| `Inc2Place` | text | 3 | Paragraph 8, Incident #2: Place of Incident | 8. What happened?: Incident 2: Place |
| `Inc2What` | text | 3 | Paragraph 8, Incident #2: Description of Incident (line 1) | 8. What happened?: Incident 2: What happened |
| `Inc2WhatLine2` | text | 3 | Paragraph 8, Incident #2: Description of Incident (line 2) | 8. What happened?: Incident 2: What happened (continues) |
| `Inc2WhatLine3` | text | 3 | Paragraph 8, Incident #2: Description of Incident (line 3) | 8. What happened?: Incident 2: What happened (continues) |
| `Inc2People` | text | 4 | Paragraph 8, Incident #2: names of all of the people who were present (line 1) | 8. What happened?: Incident 2: Who was there |
| `Inc2PeopleLine2` | text | 4 | Paragraph 8, Incident #2: names of all of the people who were present (line 2) | 8. What happened?: Incident 2: Who was there (continues) |
| `Inc3Date` | text | 4 | Paragraph 8, Incident #3: Date of Incident | 8. What happened?: Incident 3: Date |
| `Inc3Time` | text | 4 | Paragraph 8, Incident #3: Date of Incident (time of day, written after the date) | 8. What happened?: Incident 3: Time of day |
| `Inc3Place` | text | 4 | Paragraph 8, Incident #3: Place of Incident | 8. What happened?: Incident 3: Place |
| `Inc3What` | text | 4 | Paragraph 8, Incident #3: Description of Incident (line 1) | 8. What happened?: Incident 3: What happened |
| `Inc3WhatLine2` | text | 4 | Paragraph 8, Incident #3: Description of Incident (line 2) | 8. What happened?: Incident 3: What happened (continues) |
| `Inc3WhatLine3` | text | 4 | Paragraph 8, Incident #3: Description of Incident (line 3) | 8. What happened?: Incident 3: What happened (continues) |
| `Inc3People` | text | 4 | Paragraph 8, Incident #3: names of all of the people who were present (line 1) | 8. What happened?: Incident 3: Who was there |
| `Inc3PeopleLine2` | text | 4 | Paragraph 8, Incident #3: names of all of the people who were present (line 2) | 8. What happened?: Incident 3: Who was there (continues) |
| `IncidentsAttachment8a` | check line | 4 | Paragraph 8: ____ Continued on Attachment 8a | 8. What happened?: Checked for you when you add a 4th incident or an incident is too long for its lines; the rest goes on an attached page |
| `ReliefNoViolenceMe` | check line | 4 | Paragraph 9: Prohibit the Respondent from committing, or threatening to commit, acts of violence, stalking, or sex offenses against me | 9. Orders to keep you safe: Ask the court to order (check all that apply) |
| `ReliefNoViolenceFamily` | check line | 4 | Paragraph 9: the same, against my family or household members | 9. Orders to keep you safe: Ask the court to order (check all that apply) |
| `FamilyNames` | text | 4 | Paragraph 9: family or household members, whose names are: (line 1) | 9. Orders to keep you safe: Names of the family or household members to protect |
| `FamilyNamesLine2` | text | 4 | Paragraph 9: family or household members, whose names are: (line 2) | 9. Orders to keep you safe: Names of the family or household members to protect (continues from line 1) |
| `ReliefNoTracking` | check line | 4 | Paragraph 9: Prohibit a Respondent from using a tracking device | 9. Orders to keep you safe: Ask the court to order (check all that apply) |
| `ReliefNoContact` | check line | 4 | Paragraph 9: Prohibit the Respondent from harassing, annoying, telephoning, contacting, or communicating with me | 9. Orders to keep you safe: Ask the court to order (check all that apply) |
| `ReliefStayAwayMe` | check line | 4 | Paragraph 9: Order the Respondent to stay away from my residence, school, place of employment, or other place | 9. Orders to keep you safe: Ask the court to order (check all that apply) |
| `StayAwayPlaceType` | text | 4 | Paragraph 9, stay away line: which is the ____ | 9. Orders to keep you safe: What kind of place (for example, my workplace) |
| `StayAwayAddress` | text | 4 | Paragraph 9, stay away line: located at: ____ | 9. Orders to keep you safe: Where it is |
| `ReliefIndefinite` | check line | 4 | Paragraph 9: Order that this Order of Protection be effective indefinitely (lifetime registration) | 9. Orders to keep you safe: Ask the court to order (check all that apply) |
| `ReliefStayAwayFamily` | check line | 5 | Paragraph 9: Order the Respondent to stay away from locations frequented by my family or household member(s) | 9. Orders to keep you safe: Ask the court to order (check all that apply) |
| `FamilyPlaces` | text | 5 | Paragraph 9, family locations: school, or place of employment: ____ (line 1) | 9. Orders to keep you safe: Places your family or household members go |
| `FamilyPlacesLine2` | text | 5 | Paragraph 9, family locations (line 2) | 9. Orders to keep you safe: Places your family or household members go (continues) |
| `FamilyPlacesLine3` | text | 5 | Paragraph 9, family locations (line 3) | 9. Orders to keep you safe: Places your family or household members go (continues) |
| `ResidenceOwners` | text | 5 | Paragraph 9, Please complete: Please list all owners or lease signers at my residence (line 1) | 10. Your home, things, and animals: Everyone who owns or signed the lease for your home |
| `ResidenceOwnersLine2` | text | 5 | Paragraph 9, owners or lease signers (line 2) | 10. Your home, things, and animals: Everyone who owns or signed the lease for your home (continues) |
| `ResidenceOwnersLine3` | text | 5 | Paragraph 9, owners or lease signers (line 3) | 10. Your home, things, and animals: Everyone who owns or signed the lease for your home (continues) |
| `ReliefEvict` | check line | 5 | Paragraph 9: Evict the Respondent from my residence | 10. Your home, things, and animals: Ask the court to order (check all that apply) |
| `EvictAddress` | text | 5 | Paragraph 9, evict line: which is located at: ____ | 10. Your home, things, and animals: Address of the home |
| `ReliefPossession` | check line | 5 | Paragraph 9: Order the Respondent to give me the possession and use of the following | 10. Your home, things, and animals: Checked for you when you pick the home, a vehicle, or personal items below it |
| `ReliefPossessionHome` | check line | 5 | Paragraph 9, possession: The residence located at | 10. Your home, things, and animals: Ask the court to order (check all that apply) |
| `PossessionHomeAddress` | text | 5 | Paragraph 9, possession: The residence located at: ____ | 10. Your home, things, and animals: Address of the home |
| `ReliefPossessionVehicle` | check line | 5 | Paragraph 9, possession: An automobile/other motor vehicle | 10. Your home, things, and animals: Ask the court to order (check all that apply) |
| `Vehicle` | text | 5 | Paragraph 9, possession: motor vehicle described as: ____ (line 1) | 10. Your home, things, and animals: Describe the vehicle |
| `VehicleLine2` | text | 5 | Paragraph 9, vehicle description (line 2) | 10. Your home, things, and animals: Describe the vehicle (continues) |
| `ReliefPossessionItems` | check line | 5 | Paragraph 9, possession: Other necessary personal items | 10. Your home, things, and animals: Ask the court to order (check all that apply) |
| `PersonalItems` | text | 5 | Paragraph 9, possession: personal items, described as: ____ (line 1) | 10. Your home, things, and animals: Describe the items |
| `PersonalItemsLine2` | text | 5 | Paragraph 9, personal items (line 2) | 10. Your home, things, and animals: Describe the items (continues) |
| `PersonalItemsLine3` | text | 5 | Paragraph 9, personal items (line 3) | 10. Your home, things, and animals: Describe the items (continues) |
| `ReliefProtectAnimal` | check line | 5 | Paragraph 9: Prohibit Respondent from removing, harming, or disposing of the animal(s) listed below | 10. Your home, things, and animals: Ask the court to order (check all that apply) |
| `ProtectAnimal1Name` | text | 5 | Paragraph 9, animals the Respondent must not harm: Animal 1 Name | 10. Your home, things, and animals: Animal 1: Name |
| `ProtectAnimal1AgeType` | text | 5 | Paragraph 9, animals the Respondent must not harm: Animal 1 Age/Type | 10. Your home, things, and animals: Animal 1: Age/Type |
| `ProtectAnimal1SizeBreed` | text | 5 | Paragraph 9, animals the Respondent must not harm: Animal 1 Size/Breed | 10. Your home, things, and animals: Animal 1: Size/Breed |
| `ProtectAnimal1Color` | text | 5 | Paragraph 9, animals the Respondent must not harm: Animal 1 Color/Description | 10. Your home, things, and animals: Animal 1: Color/Description |
| `ProtectAnimal2Name` | text | 5 | Paragraph 9, animals the Respondent must not harm: Animal 2 Name | 10. Your home, things, and animals: Animal 2: Name |
| `ProtectAnimal2AgeType` | text | 5 | Paragraph 9, animals the Respondent must not harm: Animal 2 Age/Type | 10. Your home, things, and animals: Animal 2: Age/Type |
| `ProtectAnimal2SizeBreed` | text | 5 | Paragraph 9, animals the Respondent must not harm: Animal 2 Size/Breed | 10. Your home, things, and animals: Animal 2: Size/Breed |
| `ProtectAnimal2Color` | text | 5 | Paragraph 9, animals the Respondent must not harm: Animal 2 Color/Description | 10. Your home, things, and animals: Animal 2: Color/Description |
| `ExclusiveAnimal1Name` | text | 6 | Paragraph 9, animals for my exclusive possession: Animal 1 Name | 10. Your home, things, and animals: Animal 1: Name |
| `ExclusiveAnimal1AgeType` | text | 6 | Paragraph 9, animals for my exclusive possession: Animal 1 Age/Type | 10. Your home, things, and animals: Animal 1: Age/Type |
| `ExclusiveAnimal1SizeBreed` | text | 6 | Paragraph 9, animals for my exclusive possession: Animal 1 Size/Breed | 10. Your home, things, and animals: Animal 1: Size/Breed |
| `ExclusiveAnimal1Color` | text | 6 | Paragraph 9, animals for my exclusive possession: Animal 1 Color/Description | 10. Your home, things, and animals: Animal 1: Color/Description |
| `ExclusiveAnimal2Name` | text | 6 | Paragraph 9, animals for my exclusive possession: Animal 2 Name | 10. Your home, things, and animals: Animal 2: Name |
| `ExclusiveAnimal2AgeType` | text | 6 | Paragraph 9, animals for my exclusive possession: Animal 2 Age/Type | 10. Your home, things, and animals: Animal 2: Age/Type |
| `ExclusiveAnimal2SizeBreed` | text | 6 | Paragraph 9, animals for my exclusive possession: Animal 2 Size/Breed | 10. Your home, things, and animals: Animal 2: Size/Breed |
| `ExclusiveAnimal2Color` | text | 6 | Paragraph 9, animals for my exclusive possession: Animal 2 Color/Description | 10. Your home, things, and animals: Animal 2: Color/Description |
| `ReliefExclusiveAnimal` | check line | 6 | Paragraph 9: Order that I will have the exclusive possession, care, custody, or control of an animal(s) | 10. Your home, things, and animals: Ask the court to order (check all that apply) |
| `ReliefOtherSafety` | check line | 6 | Paragraph 9: Order the following additional relief necessary to provide for my safety and welfare | 10. Your home, things, and animals: Ask the court to order (check all that apply) |
| `OtherSafety` | text | 6 | Paragraph 9, additional relief (line 1) | 10. Your home, things, and animals: What else you are asking for |
| `OtherSafetyLine2` | text | 6 | Paragraph 9, additional relief (line 2) | 10. Your home, things, and animals: What else you are asking for (continues) |
| `OtherSafetyLine3` | text | 6 | Paragraph 9, additional relief (line 3) | 10. Your home, things, and animals: What else you are asking for (continues) |
| `OtherSafetyLine4` | text | 6 | Paragraph 9, additional relief (line 4) | 10. Your home, things, and animals: What else you are asking for (continues) |
| `ReliefParentingArrangements` | check line | 6 | Paragraph 9: Specify the arrangements for parenting time with our minor child(ren) | 11. Children, money, weapons, and phones: Ask the court to order (check all that apply) |
| `ReliefParentingSupervised` | check line | 6 | Paragraph 9: Require that parenting time be supervised by a third party | 11. Children, money, weapons, and phones: Ask the court to order (check all that apply) |
| `ReliefParentingDeny` | check line | 6 | Paragraph 9: Deny the Respondent parenting time | 11. Children, money, weapons, and phones: Ask the court to order (check all that apply) |
| `ReliefAttorneyFees` | check line | 6 | Paragraph 9: Order the Respondent to pay my attorney fees | 11. Children, money, weapons, and phones: Ask the court to order (check all that apply) |
| `ReliefRent` | check line | 6 | Paragraph 9: Order the Respondent to pay rent for my residence | 11. Children, money, weapons, and phones: Ask the court to order (check all that apply) |
| `ReliefMortgage` | check line | 6 | Paragraph 9: Order the Respondent to make payment on a mortgage for my residence | 11. Children, money, weapons, and phones: Ask the court to order (check all that apply) |
| `ReliefChildSupport` | check line | 6 | Paragraph 9: Order the Respondent to pay child support for our minor child(ren) | 11. Children, money, weapons, and phones: Ask the court to order (check all that apply) |
| `ReliefMaintenance` | check line | 6 | Paragraph 9: Order the Respondent to pay support/maintenance for me | 11. Children, money, weapons, and phones: Ask the court to order (check all that apply) |
| `ReliefReimburse` | check line | 6 | Paragraph 9: Order the Respondent to reimburse me for expenses | 11. Children, money, weapons, and phones: Ask the court to order (check all that apply) |
| `ReimburseMedical` | check line | 6 | Paragraph 9, reimburse: Medical expenses | 11. Children, money, weapons, and phones: Which expenses (check all that apply) |
| `ReimburseMedicalAmount` | text | 6 | Paragraph 9, reimburse: Medical expenses: $____ | 11. Children, money, weapons, and phones: Amount |
| `ReimburseCounseling` | check line | 6 | Paragraph 9, reimburse: Counseling | 11. Children, money, weapons, and phones: Which expenses (check all that apply) |
| `ReimburseCounselingAmount` | text | 6 | Paragraph 9, reimburse: Counseling: $____ | 11. Children, money, weapons, and phones: Amount |
| `ReimburseShelter` | check line | 6 | Paragraph 9, reimburse: Shelter | 11. Children, money, weapons, and phones: Which expenses (check all that apply) |
| `ReimburseShelterAmount` | text | 6 | Paragraph 9, reimburse: Shelter: $____ | 11. Children, money, weapons, and phones: Amount |
| `ReimburseRepair` | check line | 6 | Paragraph 9, reimburse: Repair or replacement of damaged property | 11. Children, money, weapons, and phones: Which expenses (check all that apply) |
| `ReimburseRepairAmount` | text | 7 | Paragraph 9, reimburse: damaged property: $____ | 11. Children, money, weapons, and phones: Amount |
| `ReliefOtherCosts` | check line | 7 | Paragraph 9, reimburse: Other costs or fees I have as a result of bringing this case | 11. Children, money, weapons, and phones: Which expenses (check all that apply) |
| `OtherCostsAmount` | text | 7 | Paragraph 9, reimburse: Other costs or fees: $____ | 11. Children, money, weapons, and phones: Amount |
| `ReliefNoFirearms` | check line | 7 | Paragraph 9: Prohibit the Respondent from using or possessing a firearm, ammunition, or deadly weapon | 11. Children, money, weapons, and phones: Ask the court to order (check all that apply) |
| `ReliefSurrenderWeapons` | check line | 7 | Paragraph 9: Order the Respondent to surrender the following firearm(s), ammunition, or deadly weapon(s) | 11. Children, money, weapons, and phones: Ask the court to order (check all that apply) |
| `Weapon1` | text | 7 | Paragraph 9, surrender list: item line 1 | 11. Children, money, weapons, and phones: Item 1 |
| `Weapon2` | text | 7 | Paragraph 9, surrender list: item line 2 | 11. Children, money, weapons, and phones: Item 2 |
| `Weapon3` | text | 7 | Paragraph 9, surrender list: item line 3 | 11. Children, money, weapons, and phones: Item 3 |
| `Weapon4` | text | 7 | Paragraph 9, surrender list: item line 4 | 11. Children, money, weapons, and phones: Item 4 |
| `Weapon5` | text | 7 | Paragraph 9, surrender list: item line 5 | 11. Children, money, weapons, and phones: Item 5 |
| `Weapon6` | text | 7 | Paragraph 9, surrender list: item line 6 | 11. Children, money, weapons, and phones: Item 6 |
| `WeaponsAttachment9b` | check line | 7 | Paragraph 9: ____ Continued on Attachment 9(b) | 11. Children, money, weapons, and phones: Checked for you when you list more than 6 items; the rest go on an attached page |
| `ReliefPhoneNumber` | check line | 7 | Paragraph 9: Order a wireless service provider to transfer to me the right to use telephone number(s) | 11. Children, money, weapons, and phones: Ask the court to order (check all that apply) |
| `Phone1NumberUser` | text | 7 | Paragraph 9, telephone 1: Telephone Number and User | 11. Children, money, weapons, and phones: Phone 1: Telephone Number and User |
| `Phone1Provider` | text | 7 | Paragraph 9, telephone 1: Wireless Service Provider | 11. Children, money, weapons, and phones: Phone 1: Wireless Service Provider |
| `Phone1AccountHolder` | text | 7 | Paragraph 9, telephone 1: Current Account Holder | 11. Children, money, weapons, and phones: Phone 1: Current Account Holder |
| `Phone2NumberUser` | text | 7 | Paragraph 9, telephone 2: Telephone Number and User | 11. Children, money, weapons, and phones: Phone 2: Telephone Number and User |
| `Phone2Provider` | text | 7 | Paragraph 9, telephone 2: Wireless Service Provider | 11. Children, money, weapons, and phones: Phone 2: Wireless Service Provider |
| `Phone2AccountHolder` | text | 7 | Paragraph 9, telephone 2: Current Account Holder | 11. Children, money, weapons, and phones: Phone 2: Current Account Holder |
| `PagesAttached` | text | 7 | Paragraph 10: Number of pages attached: ____ | 12. Swear to the facts: How many pages will you attach yourself, such as sworn statements? Pages this tool adds are counted for you |
| `KnowledgePersonal` | check line | 8 | Perjury statement a.: on the basis of my own personal knowledge | 12. Swear to the facts: How do you know these facts? (pick one) |
| `KnowledgeBelief` | check line | 8 | Perjury statement b.: on the basis that I have been informed and believe that the facts stated are true | 12. Swear to the facts: How do you know these facts? (pick one) |
| `SignName` | text | 8 | Signature block: ____ PETITIONER (Type or print name) | 12. Swear to the facts: Your name as you will sign it |

## Printed parts with no field

| On the paper form | Reason |
| --- | --- |
| Signature block: ____ PETITIONER (Signature) | No field is added. The person signs the printed copy in ink. PO-0102 (p. 9, item 5h) says to sign and date the petition. When e-filing, the e-filing service takes a typed /s/ signature instead (e-filing tutorial, Signature step). |
| Signature block: DATE: ____ | No field is added. It is dated by hand on the day it is signed, next to the signature. |
| Paragraph 9: Additional animals listed on Attachment 9(a) (printed twice) | Printed statement with no box or blank. When the person lists more than 2 animals, the extra animals go on an attached page titled Attachment 9(a). |
| Paragraph 9: Additional telephone numbers listed on Attachment 9(c) | Printed statement with no box or blank. When the person lists more than 2 phones, the extra phones go on an attached page titled Attachment 9(c). |

## Answers that are not on the paper form

These guided questions feed the existing checks only. They are never printed:
"I am not sure" for the county, "This is the respondent's correct legal name", the public-address comfort question,
how many people besides you to protect, "Did you see this yourself?" and the affidavit line for each incident,
and "Not sure" for other cases and school.
