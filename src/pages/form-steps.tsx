import { useId, useRef, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { INDIANA_COUNTIES } from "../domain/counties";
import { ACT_OPTIONS, GROUND_OPTIONS, RELIEF_LABELS, RELATIONSHIP_OPTIONS } from "../domain/labels";
import type { ActType, Ground, Incident, Petition, ReliefId, YesNoUnsure } from "../domain/types";
import { AreaField, CheckChoice, Note, RadioChoice, TextField, useFieldFindings } from "../components/fields";
import { Term } from "../components/Term";
import { Button } from "../components/ui/button";
import { focusForReader } from "../lib/a11y";
import {
  FORM_ROWS,
  MAX_ROWS,
  blankAnimal,
  blankCase,
  blankPhone,
  signNameOf,
  type Animal,
  type Expense,
  type FormExtras,
  type NotFamilyLine,
} from "../form/answers";
import { focusAfterRemove, newestIncidentField } from "./incident-focus";
import { PERJURY_PLAIN } from "./perjury-plain";

export interface StepProps {
  petition: Petition;
  extras: FormExtras;
  update: (patch: Partial<Petition>) => void;
  updateExtras: (patch: Partial<FormExtras>) => void;
}

export interface IncidentProps {
  updateIncident: (id: string, patch: Partial<Incident>) => void;
  addIncident: () => void;
  removeIncident: (id: string) => void;
}

function toggleItem<T extends string>(list: T[], id: T, on: boolean): T[] {
  return on ? (list.includes(id) ? list : [...list, id]) : list.filter((item) => item !== id);
}

function updateRowsAndFocus(update: () => void, fieldId: string) {
  flushSync(update);
  focusForReader(document.getElementById(fieldId));
}

function Group({ id, legend, hint, children }: { id?: string; legend: string; hint?: string; children: ReactNode }) {
  const hintId = useId();
  const tie = useFieldFindings(id ?? "", false);
  const describedBy = [hint ? hintId : null, id ? tie.describedBy : null].filter(Boolean).join(" ");
  return (
    <fieldset id={id} tabIndex={id ? -1 : undefined} className="grid gap-2 outline-none" aria-describedby={describedBy || undefined}>
      <legend className="font-semibold">{legend}</legend>
      {hint ? <p id={hintId} className="text-sm text-[#3d3832]">{hint}</p> : null}
      {children}
    </fieldset>
  );
}

/** Extra questions for a checked line, set in from the left so they read as part of it. */
function Indented({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 border-l-2 border-ink/15 pl-4">{children}</div>;
}

function YesNo({
  name,
  legend,
  value,
  onChange,
}: {
  name: string;
  legend: string;
  value: YesNoUnsure;
  onChange: (value: YesNoUnsure) => void;
}) {
  return (
    <Group id={`${name}-group`} legend={legend}>
      <RadioChoice name={name} checked={value === "no"} onChange={() => onChange("no")} label="No" />
      <RadioChoice name={name} checked={value === "yes"} onChange={() => onChange("yes")} label="Yes" />
      <RadioChoice name={name} checked={value === "unsure"} onChange={() => onChange("unsure")} label="Not sure" />
    </Group>
  );
}

const PUBLIC_NOTE = (
  <>
    This petition is a public document. A copy goes in the court&apos;s file and may be sent to the
    respondent. Write only what you are comfortable with the respondent seeing. A home address you
    keep private goes on the <Term id="confidential">Confidential Form, PO-0104</Term>, not here.
  </>
);

export function CourtStep({ petition, extras, update, updateExtras }: StepProps) {
  const countyTie = useFieldFindings("county", false);
  return (
    <div className="grid gap-5">
      <Note>
        The court&apos;s instructions ask you to fill in the county and the court name at the top.
        Leave the case number, division, and room blank. The court fills those in.
      </Note>
      <div>
        <label htmlFor="county" className="block font-semibold">
          Which county's court will get your petition?
        </label>
        <select
          id="county"
          className="mt-2 min-h-11 w-full rounded border border-ink/40 bg-white px-3 py-2"
          value={petition.county}
          aria-invalid={countyTie.invalid}
          aria-describedby={countyTie.describedBy}
          onChange={(event) => update({ county: event.target.value })}
        >
          <option value="">Choose a county</option>
          {INDIANA_COUNTIES.map((county) => (
            <option key={county} value={county}>
              {county}
            </option>
          ))}
        </select>
      </div>
      <TextField
        id="court-name"
        label="Name of the court"
        hint="The words that go between IN THE and COURT, for example Marion Superior. The clerk can tell you the court name for your county."
        value={extras.courtName}
        onChange={(courtName) => updateExtras({ courtName })}
      />
      <Group legend="Paragraph 5. This county is the right one because:" hint="Check every one that is true.">
        <CheckChoice
          checked={petition.venueRespondentLives}
          onChange={(venueRespondentLives) => update({ venueRespondentLives })}
          label="The respondent lives in this county"
        />
        <CheckChoice
          checked={petition.venueActHappened}
          onChange={(venueActHappened) => update({ venueActHappened })}
          label="Something that I describe happened in this county"
        />
        <CheckChoice
          checked={petition.venuePetitionerLives}
          onChange={(venuePetitionerLives) => update({ venuePetitionerLives })}
          label="I live in this county"
        />
        <CheckChoice
          checked={petition.venueUnsure}
          onChange={(venueUnsure) => update({ venueUnsure })}
          label="I am not sure"
          hint="This one is not on the form. It only helps the check."
        />
      </Group>
      <Note>
        There is no minimum number of days you must have lived in the county. If your job is why you
        are picking a county, ask the clerk which county can take your petition. The clerk cannot give
        legal advice.
      </Note>
    </div>
  );
}

export function PeopleStep({ petition, update }: StepProps) {
  return (
    <div className="grid gap-5">
      <Note>{PUBLIC_NOTE}</Note>
      <TextField
        id="petitioner-name"
        label="Your full name"
        hint="This goes on the Petitioner line."
        value={petition.petitionerName}
        onChange={(petitionerName) => update({ petitionerName })}
      />
      <TextField
        id="respondent-name"
        label="The respondent's full legal name"
        hint="The respondent is the person you want the order against. You need one petition for each respondent."
        value={petition.respondentName}
        onChange={(respondentName) => update({ respondentName })}
      />
      <CheckChoice
        checked={petition.willUseCorrectLegalName}
        onChange={(willUseCorrectLegalName) => update({ willUseCorrectLegalName })}
        label="This is the respondent's correct legal name."
        hint="The instructions say the court needs it before it will take your petition."
      />
      <TextField
        id="respondent-age"
        label="Paragraph 3. How old is the respondent, in years?"
        hint="The form asks for an age, not a date of birth."
        value={petition.respondentAge}
        onChange={(respondentAge) => update({ respondentAge })}
        inputMode="numeric"
      />
      <Note>
        A parent or guardian asking for protection for a child uses a different form, PO-0101. This tool fills in
        only PO-0100. Both forms are on the{" "}
        <a className="font-semibold text-pine underline" href="https://www.in.gov/courts/iocs/publications/po-forms/">
          Indiana Courts protection order forms page
        </a>
        .
      </Note>
    </div>
  );
}

export function GroundsStep({ petition, update }: StepProps) {
  return (
    <div className="grid gap-5">
      <Group id="grounds-group" legend="Paragraph 1. I am asking for protection for myself because I am or have been a victim of:" hint="Check every one that applies.">
        {GROUND_OPTIONS.map((option) => (
          <CheckChoice
            key={option.id}
            checked={petition.grounds.includes(option.id)}
            onChange={(on) => update({ grounds: toggleItem<Ground>(petition.grounds, option.id, on) })}
            label={option.label}
            hint={option.detail}
          />
        ))}
      </Group>
      <Note>
        <Term id="stalking">Stalking</Term> and <Term id="harassment">harassment</Term> are not the
        same box. <Term id="domestic">Domestic or family violence</Term> has its own definition. The
        court reads what happened, not only the boxes you check.
      </Note>
    </div>
  );
}

const NOT_FAMILY_LINES: { id: Exclude<NotFamilyLine, "">; label: string }[] = [
  { id: "stalking", label: "The respondent has committed stalking against me" },
  { id: "sex-offense", label: "The respondent has committed a sex offense against me" },
  { id: "harassment", label: "The respondent has committed repeated acts of harassment against me" },
];

export function RelationshipStep({ petition, extras, update, updateExtras }: StepProps) {
  const needsDetail = petition.relationship === "blood-adoption" || petition.relationship === "marriage";
  return (
    <div className="grid gap-5">
      <p>
        Pick the one line that fits best. A <Term id="family">family or household member</Term>{" "}
        matters for domestic or family violence. You do not need one for stalking, a sex offense, or
        harassment.
      </p>
      <Group legend="Paragraph 2. The respondent's relationship to me:">
        {RELATIONSHIP_OPTIONS.map((option) => (
          <RadioChoice
            key={option.id}
            name="relationship"
            checked={petition.relationship === option.id}
            onChange={() => update({ relationship: option.id })}
            label={option.label}
          />
        ))}
      </Group>
      {needsDetail ? (
        <Indented>
          <TextField
            id="relationship-detail"
            label="The respondent is my"
            hint="For example: sister, or former stepfather."
            value={petition.relationshipDetail}
            onChange={(relationshipDetail) => update({ relationshipDetail })}
          />
        </Indented>
      ) : null}
      {petition.relationship === "not-family" ? (
        <Indented>
          <Group legend="Which line fits best?" hint="The form says to check only one of these.">
            {NOT_FAMILY_LINES.map((line) => (
              <RadioChoice
                key={line.id}
                name="not-family-line"
                checked={extras.notFamilyLine === line.id}
                onChange={() => updateExtras({ notFamilyLine: line.id })}
                label={line.label}
              />
            ))}
          </Group>
        </Indented>
      ) : null}
      <CheckChoice
        checked={extras.lifetimeOffense}
        onChange={(lifetimeOffense) => updateExtras({ lifetimeOffense })}
        label="The respondent was convicted of a sex or violent offense against me and must register for life."
        hint="The form lists this with the relationship lines. It is needed to ask for an order that does not expire."
      />
      {extras.lifetimeOffense ? (
        <Indented>
          <TextField
            id="offense-cause"
            label="Cause number of that criminal case"
            value={extras.offenseCauseNumber}
            onChange={(offenseCauseNumber) => updateExtras({ offenseCauseNumber })}
          />
          <TextField
            id="offense-court"
            label="Court that decided it"
            hint="The words before Court, for example Marion Superior."
            value={extras.offenseCourt}
            onChange={(offenseCourt) => updateExtras({ offenseCourt })}
          />
          <TextField
            id="offense-state"
            label="State"
            value={extras.offenseState}
            onChange={(offenseState) => updateExtras({ offenseState })}
          />
          <TextField
            id="offense-date"
            label="Date of conviction"
            value={extras.offenseConvictionDate}
            onChange={(offenseConvictionDate) => updateExtras({ offenseConvictionDate })}
          />
        </Indented>
      ) : null}
    </div>
  );
}

export function CasesStep({ petition, extras, update, updateExtras }: StepProps) {
  const rows = extras.cases;
  const setRow = (index: number, patch: Partial<FormExtras["cases"][number]>) =>
    updateExtras({ cases: rows.map((row, at) => (at === index ? { ...row, ...patch } : row)) });
  return (
    <div className="grid gap-5">
      <YesNo
        name="other-case"
        legend="Paragraph 4. Is there any other court case involving you, the respondent, or a child you have with the respondent?"
        value={petition.otherCase}
        onChange={(otherCase) => update({ otherCase })}
      />
      <p className="text-sm text-[#3d3832]">
        The form means every kind of case: divorce, protection orders, paternity, guardianship,
        criminal, juvenile, civil, and military protection orders.
      </p>
      {petition.otherCase === "yes" ? (
        <Indented>
          {rows.map((row, index) => (
            <div key={index} role="group" aria-labelledby={`case-${index}-heading`} className="grid gap-3 rounded-lg bg-white p-4 shadow-card">
              <div className="flex items-center justify-between gap-3">
                <h2 id={`case-${index}-heading`} className="text-lg font-semibold text-navy">Case {index + 1}</h2>
                {rows.length > 1 ? (
                  <Button
                    variant="quiet"
                    aria-label={`Remove case ${index + 1}`}
                    onClick={() => updateRowsAndFocus(
                      () => updateExtras({ cases: rows.filter((_, at) => at !== index) }),
                      `case-${Math.min(index, rows.length - 2)}-name`,
                    )}
                  >
                    Remove
                  </Button>
                ) : null}
              </div>
              <TextField id={`case-${index}-name`} label="Case name" hint="For example: Smith v. Smith." value={row.name} onChange={(name) => setRow(index, { name })} />
              <TextField id={`case-${index}-number`} label="Case number" hint="Leave blank if you do not know it." value={row.number} onChange={(number) => setRow(index, { number })} />
              <TextField id={`case-${index}-county`} label="County and state" value={row.countyState} onChange={(countyState) => setRow(index, { countyState })} />
            </div>
          ))}
          <Button variant="secondary" disabled={rows.length >= MAX_ROWS.cases} onClick={() => updateRowsAndFocus(() => updateExtras({ cases: [...rows, blankCase()] }), `case-${rows.length}-name`)}>
            Add another case
          </Button>
          {rows.length > FORM_ROWS.cases ? (
            <p className="text-sm">The form has room for {FORM_ROWS.cases} cases. The rest go on an attached page, Attachment 4a.</p>
          ) : null}
        </Indented>
      ) : null}
      <YesNo
        name="school"
        legend="Do you and the respondent go to the same school?"
        value={petition.sameSchool}
        onChange={(sameSchool) => update({ sameSchool })}
      />
      {petition.sameSchool === "yes" ? (
        <Indented>
          <TextField
            id="school-name"
            label="School and school corporation"
            hint="The instructions ask for both, so the school can be told."
            value={extras.schoolName}
            onChange={(schoolName) => updateExtras({ schoolName })}
          />
        </Indented>
      ) : null}
    </div>
  );
}

export function AddressStep({ petition, extras, update, updateExtras }: StepProps) {
  return (
    <div className="grid gap-5">
      <Note>
        The form says this address will not be kept secret, so use a mailing address you are
        comfortable having public. The address you put on the{" "}
        <Term id="confidential">Confidential Form, PO-0104</Term>, is kept confidential. The form
        also says you may be able to get a confidential address through the Attorney General&apos;s
        Address Confidentiality Program: confidential@atg.state.in.us.
      </Note>
      <Group legend="Is the address you will write here one you are comfortable with the public and the respondent seeing?">
        {(["yes", "no", "unsure"] as const).map((value) => (
          <RadioChoice
            key={value}
            name="address-comfort"
            checked={petition.publicAddressComfort === value}
            onChange={() => update({ publicAddressComfort: value })}
            label={value === "yes" ? "Yes" : value === "no" ? "No" : "Not sure"}
          />
        ))}
      </Group>
      <TextField
        id="public-address"
        label="Paragraph 6. Public mailing address, line 1"
        hint="If you have a lawyer, you can leave this blank. A PO Box is fine."
        value={extras.publicAddress}
        onChange={(publicAddress) => updateExtras({ publicAddress })}
      />
      <TextField
        id="public-address-2"
        label="Line 2"
        hint="City, state, and ZIP code."
        value={extras.publicAddressLine2}
        onChange={(publicAddressLine2) => updateExtras({ publicAddressLine2 })}
      />
    </div>
  );
}

export function ActsStep({ petition, update }: StepProps) {
  return (
    <div className="grid gap-5">
      <Group id="acts-group" legend="Paragraph 7. The respondent has:" hint="Check every one that applies. You describe what happened on the next step.">
        {ACT_OPTIONS.map((option) => (
          <CheckChoice
            key={option.id}
            checked={petition.acts.includes(option.id)}
            onChange={(on) => update({ acts: toggleItem<ActType>(petition.acts, option.id, on) })}
            label={option.label}
          />
        ))}
      </Group>
    </div>
  );
}

export function IncidentsStep({ petition, updateIncident, addIncident, removeIncident }: StepProps & IncidentProps) {
  const listRef = useRef<HTMLDivElement>(null);
  function onRemove(incidentId: string) {
    const index = petition.incidents.findIndex((incident) => incident.id === incidentId);
    // The Remove button that had focus is gone, so move focus before it falls to the page body.
    flushSync(() => removeIncident(incidentId));
    const previousId = focusAfterRemove(petition.incidents, index);
    const target = previousId
      ? document.getElementById(`remove-${previousId}`)
      : document.getElementById("add-another-incident");
    target?.focus();
  }
  function onAdd() {
    flushSync(addIncident);
    if (listRef.current) newestIncidentField(listRef.current)?.focus();
  }
  return (
    <div ref={listRef} className="grid gap-5">
      <Note>
        Paragraph 8. Write each time it happened on its own, in your own words. For each one, the
        form asks when, where, what happened, and who was there. The form has room for{" "}
        {FORM_ROWS.incidents}. More go on an attached page, Attachment 8a.
      </Note>
      {petition.incidents.map((incident, index) => (
        <article key={incident.id} aria-labelledby={`${incident.id}-heading`} className="grid gap-4 rounded-lg bg-white p-5 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h2 id={`${incident.id}-heading`} className="text-xl font-semibold text-navy">Incident {index + 1}</h2>
            <Button variant="quiet" id={`remove-${incident.id}`} onClick={() => onRemove(incident.id)} aria-label={`Remove Incident ${index + 1}`}>
              Remove
            </Button>
          </div>
          <TextField
            id={`${incident.id}-date`}
            label="Date"
            hint="For example: March 3, 2026. If you only know the month, say so."
            value={incident.date}
            onChange={(date) => updateIncident(incident.id, { date })}
          />
          <TextField
            id={`${incident.id}-time`}
            label="Time of day"
            hint="For example: about 5:40 p.m. Leave blank if you do not know."
            value={incident.timeOfDay}
            onChange={(timeOfDay) => updateIncident(incident.id, { timeOfDay })}
          />
          <TextField
            id={`${incident.id}-place`}
            label="Place"
            hint="A city and a kind of place are enough. This form is public, so leave out an address you keep private."
            value={incident.place}
            onChange={(place) => updateIncident(incident.id, { place })}
          />
          <AreaField
            id={`${incident.id}-what`}
            label="What happened"
            hint="What did the respondent do or say? How did it affect you? You do not need legal words."
            value={incident.description}
            onChange={(description) => updateIncident(incident.id, { description })}
          />
          <TextField
            id={`${incident.id}-people`}
            label="Who was there?"
            hint="The form says to include your own name if you were there."
            value={incident.peoplePresent}
            onChange={(peoplePresent) => updateIncident(incident.id, { peoplePresent })}
          />
          <Group legend="Did you see this yourself?">
            <RadioChoice name={`${incident.id}-presence`} checked={incident.presence === "i-was-there"} onChange={() => updateIncident(incident.id, { presence: "i-was-there" })} label="I was there" />
            <RadioChoice name={`${incident.id}-presence`} checked={incident.presence === "someone-else"} onChange={() => updateIncident(incident.id, { presence: "someone-else" })} label="Someone else saw it or told me" />
            <RadioChoice name={`${incident.id}-presence`} checked={incident.presence === "unsure"} onChange={() => updateIncident(incident.id, { presence: "unsure" })} label="Not sure" />
          </Group>
          {incident.presence === "someone-else" || incident.presence === "unsure" ? (
            <CheckChoice
              checked={incident.affidavit}
              onChange={(affidavit) => updateIncident(incident.id, { affidavit })}
              label="I will attach a sworn statement (affidavit) from the person who saw it."
              hint="The instructions say that person may also have to come to court."
            />
          ) : null}
        </article>
      ))}
      <Button variant="secondary" id="add-another-incident" onClick={onAdd} disabled={petition.incidents.length >= 8}>
        Add another incident
      </Button>
      {petition.incidents.length >= 8 ? <p className="text-sm">This form takes up to eight incidents.</p> : null}
    </div>
  );
}

function ReliefCheck({
  id,
  petition,
  update,
  children,
  hint,
}: Pick<StepProps, "petition" | "update"> & { id: ReliefId; children?: ReactNode; hint?: string }) {
  const on = petition.relief.includes(id);
  return (
    <>
      <CheckChoice
        checked={on}
        onChange={(checked) => update({ relief: toggleItem<ReliefId>(petition.relief, id, checked) })}
        label={RELIEF_LABELS[id]}
        hint={hint}
      />
      {on && children ? <Indented>{children}</Indented> : null}
    </>
  );
}

function AnimalList({
  idPrefix,
  animals,
  onChange,
}: {
  idPrefix: string;
  animals: Animal[];
  onChange: (animals: Animal[]) => void;
}) {
  const set = (index: number, patch: Partial<Animal>) => onChange(animals.map((animal, at) => (at === index ? { ...animal, ...patch } : animal)));
  return (
    <>
      {animals.map((animal, index) => (
        <div key={index} role="group" aria-labelledby={`${idPrefix}-${index}-heading`} className="grid gap-3 rounded-lg bg-white p-4 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h3 id={`${idPrefix}-${index}-heading`} className="text-lg font-semibold text-navy">Animal {index + 1}</h3>
            {animals.length > 1 ? (
              <Button variant="quiet" aria-label={`Remove animal ${index + 1}`} onClick={() => updateRowsAndFocus(
                () => onChange(animals.filter((_, at) => at !== index)),
                `${idPrefix}-${Math.min(index, animals.length - 2)}-name`,
              )}>
                Remove
              </Button>
            ) : null}
          </div>
          <TextField id={`${idPrefix}-${index}-name`} label="Name" hint="For example: Max." value={animal.name} onChange={(name) => set(index, { name })} />
          <TextField id={`${idPrefix}-${index}-age`} label="Age and type" hint="For example: 9 year old dog." value={animal.ageType} onChange={(ageType) => set(index, { ageType })} />
          <TextField id={`${idPrefix}-${index}-size`} label="Size and breed" hint="For example: large 55 pound black lab." value={animal.sizeBreed} onChange={(sizeBreed) => set(index, { sizeBreed })} />
          <TextField id={`${idPrefix}-${index}-color`} label="Color and description" hint="For example: black hair, pink collar." value={animal.color} onChange={(color) => set(index, { color })} />
        </div>
      ))}
      <Button variant="secondary" disabled={animals.length >= MAX_ROWS.animals} onClick={() => updateRowsAndFocus(() => onChange([...animals, blankAnimal()]), `${idPrefix}-${animals.length}-name`)}>
        Add another animal
      </Button>
      {animals.length > FORM_ROWS.animals ? (
        <p className="text-sm">The form has room for {FORM_ROWS.animals} animals here. The rest go on an attached page, Attachment 9(a).</p>
      ) : null}
    </>
  );
}

export function SafetyStep({ petition, extras, update, updateExtras }: StepProps) {
  const relief = { petition, update };
  return (
    <div className="grid gap-5">
      <Note>
        Paragraph 9. The form says a judge may order these right away, without a hearing, unless
        harassment is the only reason. Asking for an <Term id="ex-parte">ex parte</Term> order does
        not mean you will get one.
      </Note>
      <Group legend="Ask the court to order:" hint="Check every one you want the court to consider.">
        <ReliefCheck id="no-violence-me" {...relief} />
        <ReliefCheck id="no-violence-family" {...relief}>
          <AreaField
            id="family-names"
            label="Names of the family or household members to protect"
            hint="The instructions say people you do not name here are not protected. List them on the Confidential Form too."
            value={extras.familyNames}
            onChange={(familyNames) => updateExtras({ familyNames })}
            rows={2}
          />
        </ReliefCheck>
        <TextField
          id="protected-count"
          label="How many people besides you do you want the order to protect?"
          hint="This number is not on the form. It helps the check. The instructions say one order can protect up to 9 household members."
          value={petition.protectedPeopleCount}
          onChange={(protectedPeopleCount) => update({ protectedPeopleCount })}
          inputMode="numeric"
        />
        <ReliefCheck id="no-tracking" {...relief} />
        <ReliefCheck id="no-contact" {...relief} />
        <ReliefCheck id="stay-away-me" {...relief}>
          <TextField
            id="stay-away-type"
            label="What kind of place"
            hint="For example: my workplace, or my school."
            value={extras.stayAwayPlaceType}
            onChange={(stayAwayPlaceType) => updateExtras({ stayAwayPlaceType })}
          />
          <TextField
            id="stay-away-address"
            label="Where it is"
            hint="This form is public. If the respondent does not know where this place is, talk with an advocate before you write it here."
            value={extras.stayAwayAddress}
            onChange={(stayAwayAddress) => updateExtras({ stayAwayAddress })}
          />
        </ReliefCheck>
        <ReliefCheck id="stay-away-family" {...relief}>
          <AreaField
            id="family-places"
            label="Places your family or household members go"
            hint="For example a home, a school, or a workplace."
            value={extras.familyPlaces}
            onChange={(familyPlaces) => updateExtras({ familyPlaces })}
            rows={2}
          />
        </ReliefCheck>
        <ReliefCheck
          id="indefinite"
          {...relief}
          hint="This needs the lifetime registration line on the relationship step, with the cause number, court, state, and conviction date."
        />
      </Group>
    </div>
  );
}

export function HomeStep({ petition, extras, update, updateExtras }: StepProps) {
  const relief = { petition, update };
  return (
    <div className="grid gap-5">
      <Note>
        The form says a judge may order these right away, and must still hold a hearing within 30
        days. If harassment is the only reason, these need notice and a hearing first.
      </Note>
      <AreaField
        id="residence-owners"
        label="Everyone who owns your home or signed the lease"
        hint="The form asks for this under Please complete. Leave blank if it does not apply."
        value={extras.residenceOwners}
        onChange={(residenceOwners) => updateExtras({ residenceOwners })}
        rows={2}
      />
      <Group legend="Ask the court to order:" hint="Check every one you want the court to consider.">
        <ReliefCheck id="evict" {...relief}>
          <TextField id="evict-address" label="Address of your home" hint={"This form is public. If the respondent does not know this address, talk with an advocate before you write it here."} value={extras.evictAddress} onChange={(evictAddress) => updateExtras({ evictAddress })} />
        </ReliefCheck>
        <ReliefCheck id="possession-home" {...relief}>
          <TextField id="possession-address" label="Address of the home" value={extras.possessionHomeAddress} onChange={(possessionHomeAddress) => updateExtras({ possessionHomeAddress })} />
        </ReliefCheck>
        <ReliefCheck id="possession-vehicle" {...relief}>
          <TextField id="vehicle" label="Describe the vehicle" hint="For example: year, color, make, and model." value={extras.vehicle} onChange={(vehicle) => updateExtras({ vehicle })} />
        </ReliefCheck>
        <ReliefCheck id="possession-items" {...relief}>
          <AreaField id="personal-items" label="Describe the items" value={extras.personalItems} onChange={(personalItems) => updateExtras({ personalItems })} rows={2} />
        </ReliefCheck>
        <ReliefCheck id="protect-animal" {...relief}>
          <AnimalList idPrefix="protect-animal" animals={extras.protectAnimals} onChange={(protectAnimals) => updateExtras({ protectAnimals })} />
        </ReliefCheck>
        <ReliefCheck id="exclusive-animal" {...relief}>
          <AnimalList idPrefix="exclusive-animal" animals={extras.exclusiveAnimals} onChange={(exclusiveAnimals) => updateExtras({ exclusiveAnimals })} />
        </ReliefCheck>
        <ReliefCheck id="other-safety" {...relief}>
          <AreaField id="other-safety" label="What else you are asking for" hint="For your safety, or the safety of your family or household members." value={extras.otherSafety} onChange={(otherSafety) => updateExtras({ otherSafety })} rows={3} />
        </ReliefCheck>
      </Group>
    </div>
  );
}

const EXPENSES: { key: "medical" | "counseling" | "shelter" | "repair"; label: string }[] = [
  { key: "medical", label: "Medical expenses" },
  { key: "counseling", label: "Counseling" },
  { key: "shelter", label: "Shelter" },
  { key: "repair", label: "Repair or replacement of damaged property" },
];

export function HearingStep({ petition, extras, update, updateExtras }: StepProps) {
  const relief = { petition, update };
  const setExpense = (key: (typeof EXPENSES)[number]["key"], patch: Partial<Expense>) =>
    updateExtras({ [key]: { ...extras[key], ...patch } });
  const weapons = extras.weapons;
  const phones = extras.phones;
  const setPhone = (index: number, patch: Partial<FormExtras["phones"][number]>) =>
    updateExtras({ phones: phones.map((phone, at) => (at === index ? { ...phone, ...patch } : phone)) });
  return (
    <div className="grid gap-5">
      <Note>
        The form says a judge can order these only after the respondent is told and a hearing is
        held within 30 days.
      </Note>
      <Group legend="Ask the court to order:" hint="Check every one you want the court to consider.">
        <ReliefCheck id="parenting-arrangements" {...relief} />
        <ReliefCheck id="parenting-supervised" {...relief} />
        <ReliefCheck id="parenting-deny" {...relief} />
        <ReliefCheck id="attorney-fees" {...relief} />
        <ReliefCheck id="rent" {...relief} />
        <ReliefCheck id="mortgage" {...relief} />
        <ReliefCheck id="child-support" {...relief} />
        <ReliefCheck id="maintenance" {...relief} />
        <ReliefCheck id="reimburse" {...relief}>
          <p className="text-sm">The form says to give the amount for each expense and bring proof of it to the hearing.</p>
          {EXPENSES.map((expense) => (
            <div key={expense.key} className="grid gap-2">
              <CheckChoice checked={extras[expense.key].on} onChange={(on) => setExpense(expense.key, { on })} label={expense.label} />
              {extras[expense.key].on ? (
                <TextField id={`expense-${expense.key}`} label={`${expense.label}: amount in dollars`} value={extras[expense.key].amount} onChange={(amount) => setExpense(expense.key, { amount })} inputMode="decimal" />
              ) : null}
            </div>
          ))}
        </ReliefCheck>
        <ReliefCheck id="other-costs" {...relief}>
          <TextField id="other-costs-amount" label="Amount in dollars" value={extras.otherCostsAmount} onChange={(otherCostsAmount) => updateExtras({ otherCostsAmount })} inputMode="decimal" />
        </ReliefCheck>
        <ReliefCheck id="no-firearms" {...relief} />
        <ReliefCheck id="surrender-weapons" {...relief}>
          {weapons.map((weapon, index) => (
            <div key={index} className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <TextField id={`weapon-${index}`} label={`Item ${index + 1}`} value={weapon} onChange={(value) => updateExtras({ weapons: weapons.map((item, at) => (at === index ? value : item)) })} />
              </div>
              {weapons.length > 1 ? (
                <Button variant="quiet" aria-label={`Remove item ${index + 1}`} onClick={() => updateRowsAndFocus(
                  () => updateExtras({ weapons: weapons.filter((_, at) => at !== index) }),
                  `weapon-${Math.min(index, weapons.length - 2)}`,
                )}>
                  Remove
                </Button>
              ) : null}
            </div>
          ))}
          <Button variant="secondary" disabled={weapons.length >= MAX_ROWS.weapons} onClick={() => updateRowsAndFocus(() => updateExtras({ weapons: [...weapons, ""] }), `weapon-${weapons.length}`)}>
            Add another item
          </Button>
          {weapons.length > FORM_ROWS.weapons ? <p className="text-sm">The form has room for {FORM_ROWS.weapons}. The rest go on Attachment 9(b).</p> : null}
        </ReliefCheck>
        <ReliefCheck id="phone-number" {...relief}>
          {phones.map((phone, index) => (
            <div key={index} role="group" aria-labelledby={`phone-${index}-heading`} className="grid gap-3 rounded-lg bg-white p-4 shadow-card">
              <div className="flex items-center justify-between gap-3">
                <h3 id={`phone-${index}-heading`} className="text-lg font-semibold text-navy">Phone {index + 1}</h3>
                {phones.length > 1 ? (
                  <Button variant="quiet" aria-label={`Remove phone ${index + 1}`} onClick={() => updateRowsAndFocus(
                    () => updateExtras({ phones: phones.filter((_, at) => at !== index) }),
                    `phone-${Math.min(index, phones.length - 2)}-number`,
                  )}>
                    Remove
                  </Button>
                ) : null}
              </div>
              <TextField id={`phone-${index}-number`} label="Phone number and who uses it" value={phone.numberUser} onChange={(numberUser) => setPhone(index, { numberUser })} />
              <TextField id={`phone-${index}-provider`} label="Wireless service provider" value={phone.provider} onChange={(provider) => setPhone(index, { provider })} />
              <TextField id={`phone-${index}-holder`} label="Current account holder" value={phone.accountHolder} onChange={(accountHolder) => setPhone(index, { accountHolder })} />
            </div>
          ))}
          <Button variant="secondary" disabled={phones.length >= MAX_ROWS.phones} onClick={() => updateRowsAndFocus(() => updateExtras({ phones: [...phones, blankPhone()] }), `phone-${phones.length}-number`)}>
            Add another phone
          </Button>
          <p className="text-sm">The form notes that the phone company&apos;s normal rules for a new account still apply, and that you would pay for the account.</p>
        </ReliefCheck>
      </Group>
    </div>
  );
}

export function SignStep(props: StepProps) {
  const { petition, extras, update, updateExtras } = props;
  return (
    <div className="grid gap-5">
      <p>
        When you sign the petition, you swear that what it says is true. The form calls this signing
        &ldquo;under the penalties for perjury.&rdquo; {PERJURY_PLAIN}
      </p>
      <Group legend="How do you know these facts?">
        <RadioChoice name="knowledge" checked={petition.knowledge === "personal"} onChange={() => update({ knowledge: "personal" })} label="I know them myself (a.)" />
        <RadioChoice
          name="knowledge"
          checked={petition.knowledge === "information-belief"}
          onChange={() => update({ knowledge: "information-belief" })}
          label="I was told about them and believe them (b.)"
          hint="If this is the only reason, the form says to attach sworn statements from people who know the facts."
        />
        <RadioChoice name="knowledge" checked={petition.knowledge === "both"} onChange={() => update({ knowledge: "both" })} label="Some of both (a. and b.)" />
      </Group>
      <TextField
        id="sign-name"
        label="Your name as you will sign it"
        hint="This is typed on the line under the signature. It should match your name at the top."
        value={signNameOf({ petition, extras })}
        onChange={(signName) => updateExtras({ signName })}
      />
      <TextField
        id="own-pages"
        label="Paragraph 10. How many pages will you attach yourself?"
        hint="For example, sworn statements from witnesses. Leave blank for none. Pages this tool adds are counted for you."
        value={extras.ownPagesAttached}
        onChange={(ownPagesAttached) => updateExtras({ ownPagesAttached })}
        inputMode="numeric"
      />
      <Note>
        The signature and the date are left blank on the PDF. You sign and date the printed copy by
        hand.
      </Note>
    </div>
  );
}
