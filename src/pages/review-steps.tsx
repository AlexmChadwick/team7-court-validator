import { useRef } from "react";
import { flushSync } from "react-dom";
import { INDIANA_COUNTIES } from "../domain/counties";
import {
  ACT_OPTIONS,
  GROUND_OPTIONS,
  RELIEF_GROUPS,
  RELIEF_LABELS,
  RELATIONSHIP_OPTIONS,
  actLabel,
  groundLabel,
  knowledgeLabel,
  presenceLabel,
  relationshipLabel,
  yesNoLabel,
} from "../domain/labels";
import type { ActType, Ground, Incident, Petition, ReliefId } from "../domain/types";
import { AreaField, CheckChoice, Note, RadioChoice, TextField } from "../components/fields";
import { Term } from "../components/Term";
import { Button } from "../components/ui/button";
import { focusAfterRemove, newestIncidentField } from "./incident-focus";
import { PERJURY_PLAIN } from "./perjury-plain";

function toggleItem<T extends string>(list: T[], id: T, on: boolean): T[] {
  return on ? (list.includes(id) ? list : [...list, id]) : list.filter((item) => item !== id);
}

export function PeopleStep({
  petition,
  update,
}: {
  petition: Petition;
  update: (patch: Partial<Petition>) => void;
}) {
  return (
    <div className="grid gap-5">
      <Note>
        Use practice names only. The real petition is a public document. A home address, date of
        birth, and Social Security number belong on the{" "}
        <Term id="confidential">confidential form, PO-0104</Term>, not here.
      </Note>
      <TextField
        id="petitioner-name"
        label="Practice name for you (the petitioner)"
        hint="Optional. A made-up name is fine."
        value={petition.petitionerName}
        onChange={(petitionerName) => update({ petitionerName })}
      />
      <TextField
        id="respondent-name"
        label="Practice name for the respondent"
        hint="Do not type a real person’s name into this website."
        value={petition.respondentName}
        onChange={(respondentName) => update({ respondentName })}
      />
      <CheckChoice
        checked={petition.willUseCorrectLegalName}
        onChange={(willUseCorrectLegalName) => update({ willUseCorrectLegalName })}
        label="On the real form, I will use the respondent’s correct legal name."
        hint="The instructions say you need that name in order to file."
      />
      <TextField
        id="respondent-age"
        label="How old is the respondent, in years?"
        hint="The form asks for an age, not a date of birth."
        value={petition.respondentAge}
        onChange={(respondentAge) => update({ respondentAge })}
        inputMode="numeric"
      />
      <fieldset className="grid gap-2">
        <legend className="font-semibold">
          Will the mailing address on the real petition be one you are comfortable having the
          public and the respondent see?
        </legend>
        <RadioChoice
          name="address-comfort"
          checked={petition.publicAddressComfort === "yes"}
          onChange={() => update({ publicAddressComfort: "yes" })}
          label="Yes"
        />
        <RadioChoice
          name="address-comfort"
          checked={petition.publicAddressComfort === "no"}
          onChange={() => update({ publicAddressComfort: "no" })}
          label="No"
        />
        <RadioChoice
          name="address-comfort"
          checked={petition.publicAddressComfort === "unsure"}
          onChange={() => update({ publicAddressComfort: "unsure" })}
          label="Not sure"
        />
      </fieldset>
      <TextField
        id="protected-count"
        label="How many other people do you want the order to protect?"
        hint="If you list nobody else, the instructions say only you are protected. More than nine people need a second petition."
        value={petition.protectedPeopleCount}
        onChange={(protectedPeopleCount) => update({ protectedPeopleCount })}
        inputMode="numeric"
      />
      <Note>
        A parent or guardian filing for a child uses a different form, PO-0101, not this PO-0100
        practice check. This tool does not build PO-0101. The form is listed on the{" "}
        <a
          className="font-semibold text-pine underline"
          href="https://www.in.gov/courts/iocs/publications/po-forms/"
        >
          Indiana Courts protection order forms page
        </a>
        .
      </Note>
    </div>
  );
}

export function RelationshipStep({
  petition,
  update,
}: {
  petition: Petition;
  update: (patch: Partial<Petition>) => void;
}) {
  const needsDetail =
    petition.relationship === "blood-adoption" || petition.relationship === "marriage";
  return (
    <div className="grid gap-4">
      <p>
        Check the one line that best fits. A <Term id="family">family or household member</Term>{" "}
        matters for domestic or family violence. It is not required for stalking, a sex offense, or
        harassment.
      </p>
      <fieldset className="grid gap-2">
        <legend className="font-semibold">The respondent’s relationship to me</legend>
        {RELATIONSHIP_OPTIONS.map((option) => (
          <RadioChoice
            key={option.id}
            name="relationship"
            checked={petition.relationship === option.id}
            onChange={() => update({ relationship: option.id })}
            label={option.label}
          />
        ))}
      </fieldset>
      {needsDetail ? (
        <TextField
          id="relationship-detail"
          label="The respondent is my…"
          hint="The form has a blank here. Example: sister, or former step-parent."
          value={petition.relationshipDetail}
          onChange={(relationshipDetail) => update({ relationshipDetail })}
        />
      ) : null}
    </div>
  );
}

export function GroundsStep({
  petition,
  update,
}: {
  petition: Petition;
  update: (patch: Partial<Petition>) => void;
}) {
  return (
    <div className="grid gap-5">
      <fieldset className="grid gap-2">
        <legend className="font-semibold">Paragraph 1. I am filing for myself because:</legend>
        <p className="text-sm text-[#3d3832]">Check every line that applies.</p>
        {GROUND_OPTIONS.map((option) => (
          <CheckChoice
            key={option.id}
            checked={petition.grounds.includes(option.id)}
            onChange={(on) =>
              update({ grounds: toggleItem<Ground>(petition.grounds, option.id, on) })
            }
            label={option.label}
            hint={option.detail}
          />
        ))}
      </fieldset>
      <Note>
        <Term id="stalking">Stalking</Term> and <Term id="harassment">harassment</Term> are not the
        same box. <Term id="domestic">Domestic or family violence</Term> has its own definition. The
        court reads what happened, not only the box you check.
      </Note>
      <fieldset className="grid gap-2">
        <legend className="font-semibold">Paragraph 7. The acts I want the court to read:</legend>
        {ACT_OPTIONS.map((option) => (
          <CheckChoice
            key={option.id}
            checked={petition.acts.includes(option.id)}
            onChange={(on) => update({ acts: toggleItem<ActType>(petition.acts, option.id, on) })}
            label={option.label}
          />
        ))}
      </fieldset>
    </div>
  );
}

export function IncidentsStep({
  petition,
  updateIncident,
  addIncident,
  removeIncident,
}: {
  petition: Petition;
  updateIncident: (id: string, patch: Partial<Incident>) => void;
  addIncident: () => void;
  removeIncident: (id: string) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  function onRemove(incidentId: string) {
    const index = petition.incidents.findIndex((incident) => incident.id === incidentId);
    // The Remove button that had focus is gone, so focus falls to the page body
    // unless we move it. Render first so a full list's Add button is enabled again.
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
        Write what happened in ordinary words. You will see flags after you finish the whole
        practice petition, not while you are still typing. The form asks for the date, the place,
        what happened, and who was there.
      </Note>
      {petition.incidents.map((incident, index) => (
        <article key={incident.id} className="grid gap-4 rounded-lg bg-white p-5 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-navy">Incident {index + 1}</h2>
            <Button
              variant="quiet"
              id={`remove-${incident.id}`}
              onClick={() => onRemove(incident.id)}
              aria-label={`Remove Incident ${index + 1}`}
            >
              Remove
            </Button>
          </div>
          <TextField
            id={`${incident.id}-date`}
            label="Date"
            hint="Example: March 3, 2026. If you only know the month, say so."
            value={incident.date}
            onChange={(date) => updateIncident(incident.id, { date })}
          />
          <TextField
            id={`${incident.id}-time`}
            label="Time of day"
            hint="Example: about 5:40 p.m. Leave blank if you do not know."
            value={incident.timeOfDay}
            onChange={(timeOfDay) => updateIncident(incident.id, { timeOfDay })}
          />
          <TextField
            id={`${incident.id}-place`}
            label="Place"
            hint="A city and a kind of place are enough. Do not put a confidential home address here."
            value={incident.place}
            onChange={(place) => updateIncident(incident.id, { place })}
          />
          <AreaField
            id={`${incident.id}-what`}
            label="What happened"
            hint="What was done or said? You do not need legal words."
            value={incident.description}
            onChange={(description) => updateIncident(incident.id, { description })}
          />
          <TextField
            id={`${incident.id}-people`}
            label="Who was present?"
            hint="Include your own practice name if you were there."
            value={incident.peoplePresent}
            onChange={(peoplePresent) => updateIncident(incident.id, { peoplePresent })}
          />
          <fieldset className="grid gap-2">
            <legend className="font-semibold">Did you see this yourself?</legend>
            <RadioChoice
              name={`${incident.id}-presence`}
              checked={incident.presence === "i-was-there"}
              onChange={() => updateIncident(incident.id, { presence: "i-was-there" })}
              label="I was there"
            />
            <RadioChoice
              name={`${incident.id}-presence`}
              checked={incident.presence === "someone-else"}
              onChange={() => updateIncident(incident.id, { presence: "someone-else" })}
              label="Someone else saw it or told me"
            />
            <RadioChoice
              name={`${incident.id}-presence`}
              checked={incident.presence === "unsure"}
              onChange={() => updateIncident(incident.id, { presence: "unsure" })}
              label="Not sure"
            />
          </fieldset>
          {incident.presence === "someone-else" || incident.presence === "unsure" ? (
            <CheckChoice
              checked={incident.affidavit}
              onChange={(affidavit) => updateIncident(incident.id, { affidavit })}
              label="I will attach a sworn affidavit from the person who saw it."
              hint="The instructions say that person may also have to come to court."
            />
          ) : null}
        </article>
      ))}
      <Button
        variant="secondary"
        id="add-another-incident"
        onClick={onAdd}
        disabled={petition.incidents.length >= 8}
      >
        Add another incident
      </Button>
      {petition.incidents.length >= 8 ? (
        <p className="text-sm">The form says to add extra pages after three incidents. This practice check holds eight.</p>
      ) : null}
    </div>
  );
}

export function ReliefStep({
  petition,
  update,
}: {
  petition: Petition;
  update: (patch: Partial<Petition>) => void;
}) {
  return (
    <div className="grid gap-5">
      <Note>
        Filing the real form asks for an <Term id="ex-parte">ex parte</Term> order. That means an
        order before the other person is heard. It is not automatic.
      </Note>
      {RELIEF_GROUPS.map((group) => (
        <fieldset key={group.id} className="grid gap-2">
          <legend className="font-semibold">{group.title}</legend>
          <p className="text-sm text-[#3d3832]">{group.note}</p>
          {group.items.map((item) => (
            <CheckChoice
              key={item.id}
              checked={petition.relief.includes(item.id)}
              onChange={(on) =>
                update({ relief: toggleItem<ReliefId>(petition.relief, item.id, on) })
              }
              label={item.label}
            />
          ))}
        </fieldset>
      ))}
      {petition.relief.includes("indefinite") ? (
        <CheckChoice
          checked={petition.indefiniteOrderReady}
          onChange={(indefiniteOrderReady) => update({ indefiniteOrderReady })}
          label="On the real form I will include the cause number, court, and conviction date for the lifetime-registration case."
        />
      ) : null}
    </div>
  );
}

export function CountyStep({
  petition,
  update,
}: {
  petition: Petition;
  update: (patch: Partial<Petition>) => void;
}) {
  return (
    <div className="grid gap-5">
      <div>
        <label htmlFor="county" className="block font-semibold">
          County where you plan to file
        </label>
        <select
          id="county"
          className="mt-2 min-h-11 w-full rounded-xl border border-ink/20 bg-white px-3 py-3"
          value={petition.county}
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
      <fieldset className="grid gap-2">
        <legend className="font-semibold">This case is filed in this county because:</legend>
        <CheckChoice
          checked={petition.venuePetitionerLives}
          onChange={(venuePetitionerLives) => update({ venuePetitionerLives })}
          label="I live in this county"
        />
        <CheckChoice
          checked={petition.venueRespondentLives}
          onChange={(venueRespondentLives) => update({ venueRespondentLives })}
          label="The respondent lives in this county"
        />
        <CheckChoice
          checked={petition.venueActHappened}
          onChange={(venueActHappened) => update({ venueActHappened })}
          label="An incident happened in this county"
        />
        <CheckChoice
          checked={petition.venueUnsure}
          onChange={(venueUnsure) => update({ venueUnsure })}
          label="I am not sure"
        />
      </fieldset>
      <Note>
        There is no minimum number of days you must have lived in the county. The instructions
        also mention a job rule. The law the deskbook quotes lists only the three places above, so
        this check does not add one. If your job is why you are picking a county, ask the clerk
        which county can take the filing. The clerk cannot give legal advice.
      </Note>
      <fieldset className="grid gap-2">
        <legend className="font-semibold">Is there another court case with the respondent?</legend>
        <RadioChoice
          name="other-case"
          checked={petition.otherCase === "no"}
          onChange={() => update({ otherCase: "no" })}
          label="No"
        />
        <RadioChoice
          name="other-case"
          checked={petition.otherCase === "yes"}
          onChange={() => update({ otherCase: "yes" })}
          label="Yes"
        />
        <RadioChoice
          name="other-case"
          checked={petition.otherCase === "unsure"}
          onChange={() => update({ otherCase: "unsure" })}
          label="Not sure"
        />
      </fieldset>
      {petition.otherCase === "yes" ? (
        <AreaField
          id="other-case-note"
          label="What do you know about that case?"
          hint="Case type, county, and number if you have it. Practice details only."
          value={petition.otherCaseNote}
          onChange={(otherCaseNote) => update({ otherCaseNote })}
          rows={3}
        />
      ) : null}
      <fieldset className="grid gap-2">
        <legend className="font-semibold">Do you and the respondent attend the same school?</legend>
        <RadioChoice
          name="school"
          checked={petition.sameSchool === "no"}
          onChange={() => update({ sameSchool: "no" })}
          label="No"
        />
        <RadioChoice
          name="school"
          checked={petition.sameSchool === "yes"}
          onChange={() => update({ sameSchool: "yes" })}
          label="Yes"
        />
        <RadioChoice
          name="school"
          checked={petition.sameSchool === "unsure"}
          onChange={() => update({ sameSchool: "unsure" })}
          label="Not sure"
        />
      </fieldset>
    </div>
  );
}

export function KnowledgeStep({
  petition,
  update,
}: {
  petition: Petition;
  update: (patch: Partial<Petition>) => void;
}) {
  return (
    <div className="grid gap-4">
      <p>
        On the real petition, you sign to say the facts are true. The form calls this signing
        &ldquo;under penalties for perjury.&rdquo; {PERJURY_PLAIN} The form also asks whether you
        know the facts yourself.
      </p>
      <fieldset className="grid gap-2">
        <legend className="font-semibold">These facts are true:</legend>
        <RadioChoice
          name="knowledge"
          checked={petition.knowledge === "personal"}
          onChange={() => update({ knowledge: "personal" })}
          label="On the basis of my own personal knowledge"
        />
        <RadioChoice
          name="knowledge"
          checked={petition.knowledge === "information-belief"}
          onChange={() => update({ knowledge: "information-belief" })}
          label="Because I have been informed and believe them"
          hint="If this is the only basis, the form says to attach affidavits from people with personal knowledge."
        />
        <RadioChoice
          name="knowledge"
          checked={petition.knowledge === "both"}
          onChange={() => update({ knowledge: "both" })}
          label="Some of both"
        />
      </fieldset>
    </div>
  );
}

export function ReviewStep({ petition }: { petition: Petition }) {
  const rows: { label: string; value: string }[] = [
    { label: "Practice name", value: petition.petitionerName || "Not entered" },
    { label: "Respondent practice name", value: petition.respondentName || "Not entered" },
    { label: "Correct legal name on the real form", value: petition.willUseCorrectLegalName ? "Yes" : "Not checked" },
    { label: "Respondent age", value: petition.respondentAge || "Not entered" },
    { label: "Public address is okay", value: yesNoLabel(petition.publicAddressComfort) },
    { label: "Relationship", value: relationshipLabel(petition.relationship) },
    { label: "Relationship detail", value: petition.relationshipDetail || "None" },
    {
      label: "Grounds",
      value: petition.grounds.length ? petition.grounds.map(groundLabel).join("; ") : "None checked",
    },
    {
      label: "Acts",
      value: petition.acts.length ? petition.acts.map(actLabel).join("; ") : "None checked",
    },
    { label: "County", value: petition.county || "Not chosen" },
    {
      label: "Why this county",
      value: [
        petition.venuePetitionerLives ? "I live here" : "",
        petition.venueRespondentLives ? "Respondent lives here" : "",
        petition.venueActHappened ? "An incident happened here" : "",
        petition.venueUnsure ? "Not sure" : "",
      ]
        .filter(Boolean)
        .join("; ") || "None marked",
    },
    { label: "Other case", value: yesNoLabel(petition.otherCase) },
    { label: "How you know", value: knowledgeLabel(petition.knowledge) },
    {
      label: "Requests",
      value: petition.relief.length
        ? petition.relief.map((id) => RELIEF_LABELS[id]).join("; ")
        : "None checked",
    },
  ];
  return (
    <div className="grid gap-4">
      <Note>
        Nothing is flagged on this screen. The next step shows the whole list at once, so you can
        finish your story first.
      </Note>
      <dl className="grid gap-3">
        {rows.map((row) => (
          <div key={row.label} className="border border-ink/15 bg-white px-4 py-3">
            <dt className="text-sm font-semibold text-[#3d3832]">{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      <h2 className="text-xl font-semibold text-navy">Incidents</h2>
      <ol className="grid gap-3">
        {petition.incidents.map((incident, index) => (
          <li key={incident.id} className="border border-ink/15 bg-white px-4 py-3">
            <p className="font-semibold">Incident {index + 1}</p>
            <p className="text-sm">
              {incident.date || "No date"} · {incident.timeOfDay || "No time of day"} ·{" "}
              {incident.place || "No place"}
            </p>
            <p className="mt-1">{incident.description || "No description"}</p>
            <p className="mt-1 text-sm text-[#3d3832]">
              Present: {incident.peoplePresent || "Not listed"} · {presenceLabel(incident.presence)}
              {incident.affidavit ? " · Affidavit marked" : ""}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
