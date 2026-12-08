import { INDIANA_COUNTIES } from "../../domain/counties";
import { ACT_OPTIONS, GROUND_OPTIONS, RELATIONSHIP_OPTIONS } from "../../domain/labels";
import type { ActType, Ground, Relationship, YesNoUnsure } from "../../domain/types";
import { FORM_ROWS, MAX_ROWS, blankCase, type NotFamilyLine } from "../../form/answers";
import { ChoiceGroup, SelectField, TextField } from "../ui/Field";
import { RepeatList } from "../ui/RepeatList";
import { CheckTile } from "../ui/Tiles";
import { useAnswerChecks } from "./checks";
import { FillScreenFrame, useFill } from "./FillShell";

export function toggle<T extends string>(list: readonly T[], id: T, on: boolean): T[] {
  return on ? (list.includes(id) ? [...list] : [...list, id]) : list.filter((item) => item !== id);
}

/** Yes, No and Not sure as three radio tiles. */
export function YesNoTiles({ name, value, onChange }: { name: string; value: YesNoUnsure; onChange: (value: YesNoUnsure) => void }) {
  return (
    <>
      <CheckTile type="radio" name={name} label="Yes" checked={value === "yes"} onChange={() => onChange("yes")} />
      <CheckTile type="radio" name={name} label="No" checked={value === "no"} onChange={() => onChange("no")} />
      <CheckTile type="radio" name={name} label="Not sure" checked={value === "unsure"} onChange={() => onChange("unsure")} />
    </>
  );
}

export function CourtScreen() {
  const { petition, extras, update, updateExtras } = useFill();
  const county = useAnswerChecks("county");
  const court = useAnswerChecks("courtName");
  return (
    <FillScreenFrame
      pageTitle="Which county"
      title="Which county will hear your petition?"
      lead="Usually the county where you live, where they live, or where something happened. You’ll say which on the next screen."
    >
      <SelectField
        label="County"
        placeholder="Choose a county"
        options={INDIANA_COUNTIES}
        value={petition.county}
        onChange={(event) => update({ county: event.target.value })}
        onBlur={county.onBlur}
        check={county.check}
        tone={county.tone}
      />
      <TextField
        label="Name of the court"
        help="The words between “IN THE” and “COURT” at the top of the form, such as Marion Superior. The clerk’s office can tell you."
        value={extras.courtName}
        onChange={(event) => updateExtras({ courtName: event.target.value })}
        onBlur={court.onBlur}
        check={court.check}
        tone={court.tone}
      />
    </FillScreenFrame>
  );
}

export function CountyReasonScreen() {
  const { petition, update } = useFill();
  const venue = useAnswerChecks("venue");
  return (
    <FillScreenFrame pageTitle="Why this county">
      <ChoiceGroup
        question
        legend="Why is this the right county?"
        help="Choose every one that’s true. There’s no minimum time you must have lived there."
        check={venue.check}
      >
        <CheckTile label="I live in this county" checked={petition.venuePetitionerLives} onChange={(on) => { update({ venuePetitionerLives: on }); venue.onBlur(); }} />
        <CheckTile label="They live in this county" checked={petition.venueRespondentLives} onChange={(on) => { update({ venueRespondentLives: on }); venue.onBlur(); }} />
        <CheckTile
          label="Something I describe happened in this county"
          checked={petition.venueActHappened}
          onChange={(on) => { update({ venueActHappened: on }); venue.onBlur(); }}
        />
        <CheckTile
          label="I’m not sure"
          description="Not printed on the form. The clerk’s office can tell you which county can take it."
          checked={petition.venueUnsure}
          onChange={(on) => { update({ venueUnsure: on }); venue.onBlur(); }}
        />
      </ChoiceGroup>
    </FillScreenFrame>
  );
}

export function NamesScreen() {
  const { petition, update } = useFill();
  const me = useAnswerChecks("petitionerName");
  const them = useAnswerChecks("respondentName");
  const age = useAnswerChecks("respondentAge");
  return (
    <FillScreenFrame
      pageTitle="Names"
      title="Who is this petition about?"
      lead="The court puts these names on the order and uses them to find the other person."
    >
      <TextField
        label="Your full name"
        autoComplete="off"
        value={petition.petitionerName}
        onChange={(event) => update({ petitionerName: event.target.value })}
        onBlur={me.onBlur}
        check={me.check}
        tone={me.tone}
      />
      <TextField
        label="Their full legal name"
        help="The name on their ID, if you know it. Each person you want an order against needs their own petition."
        autoComplete="off"
        value={petition.respondentName}
        onChange={(event) => update({ respondentName: event.target.value })}
        onBlur={them.onBlur}
        check={them.check}
        tone={them.tone}
      />
      <TextField
        label="Their age"
        help="In years. The form asks for an age, not a date of birth."
        width="short"
        inputMode="numeric"
        autoComplete="off"
        value={petition.respondentAge}
        onChange={(event) => update({ respondentAge: event.target.value })}
        onBlur={age.onBlur}
        check={age.check}
        tone={age.tone}
      />
    </FillScreenFrame>
  );
}

export function AddressScreen() {
  const { petition, extras, update, updateExtras } = useFill();
  const address = useAnswerChecks("publicAddress");
  return (
    <FillScreenFrame
      pageTitle="Mailing address"
      title="Where can the court mail you?"
      lead="This address isn’t kept private, and they may see it. Use one you’re comfortable sharing, such as a PO box. A private address goes on the Confidential Form, PO-0104, instead."
    >
      <ChoiceGroup legend="Are you comfortable with them seeing the address you’ll write here?" columns="row" check={address.check}>
        <YesNoTiles
          name="address-comfort"
          value={petition.publicAddressComfort}
          onChange={(publicAddressComfort) => {
            update({ publicAddressComfort });
            address.onBlur();
          }}
        />
      </ChoiceGroup>
      <TextField
        label="Mailing address"
        help="If a lawyer is helping you, you can leave this blank."
        autoComplete="off"
        value={extras.publicAddress}
        onChange={(event) => updateExtras({ publicAddress: event.target.value })}
      />
      <TextField
        label="City, state and ZIP code"
        autoComplete="off"
        value={extras.publicAddressLine2}
        onChange={(event) => updateExtras({ publicAddressLine2: event.target.value })}
      />
    </FillScreenFrame>
  );
}

export function OtherCasesScreen() {
  const { petition, extras, update, updateExtras } = useFill();
  const cases = useAnswerChecks("otherCases");
  return (
    <FillScreenFrame pageTitle="Other court cases">
      <ChoiceGroup
        question
        legend="Are there other court cases involving you, them, or a child you share?" columns="row"
        help="Any kind: divorce, custody, other protection orders, criminal, juvenile or military."
        check={cases.check}
      >
        <YesNoTiles
          name="other-case"
          value={petition.otherCase}
          onChange={(otherCase) => {
            update({ otherCase });
            cases.onBlur();
          }}
        />
      </ChoiceGroup>
      {petition.otherCase === "yes" ? (
        <RepeatList
          items={extras.cases}
          itemLabel={(index) => `Case ${index + 1}`}
          blank={blankCase}
          onChange={(rows) => updateExtras({ cases: rows })}
          addLabel="Add another case"
          max={MAX_ROWS.cases}
          formRows={FORM_ROWS.cases}
          overflowNote="an attached page, Attachment 4a"
          firstFieldId={(index) => `case-${index}-name`}
          render={(row, index, set) => (
            <>
              <TextField id={`case-${index}-name`} label="Case name" help="For example: Smith v. Smith." value={row.name} onChange={(event) => set({ ...row, name: event.target.value })} />
              <TextField label="Case number" help="Leave it blank if you don’t know it." value={row.number} onChange={(event) => set({ ...row, number: event.target.value })} />
              <TextField label="County and state" value={row.countyState} onChange={(event) => set({ ...row, countyState: event.target.value })} />
            </>
          )}
        />
      ) : null}
    </FillScreenFrame>
  );
}

export function SchoolScreen() {
  const { petition, extras, update, updateExtras } = useFill();
  const school = useAnswerChecks("school");
  return (
    <FillScreenFrame pageTitle="School">
      <ChoiceGroup question legend="Do you and they go to the same school?" columns="row" check={petition.sameSchool === "yes" ? undefined : school.check}>
        <YesNoTiles name="school" value={petition.sameSchool} onChange={(sameSchool) => update({ sameSchool })} />
      </ChoiceGroup>
      {petition.sameSchool === "yes" ? (
        <TextField
          label="School and school corporation"
          help="The court’s instructions ask for both, so the school can be told about the order."
          value={extras.schoolName}
          onChange={(event) => updateExtras({ schoolName: event.target.value })}
          onBlur={school.onBlur}
          check={school.check}
          tone={school.tone}
        />
      ) : null}
    </FillScreenFrame>
  );
}

export function ReasonsScreen() {
  const { petition, update } = useFill();
  const grounds = useAnswerChecks("grounds");
  return (
    <FillScreenFrame pageTitle="Why you’re asking">
      <ChoiceGroup
        question
        legend="Why are you asking for protection?"
        help="Choose every one that applies. The judge reads what happened, not only these choices."
        check={grounds.check}
      >
        {GROUND_OPTIONS.map((option) => (
          <CheckTile
            key={option.id}
            label={option.label}
            description={option.detail}
            checked={petition.grounds.includes(option.id)}
            onChange={(on) => {
              update({ grounds: toggle<Ground>(petition.grounds, option.id, on) });
              grounds.onBlur();
            }}
          />
        ))}
      </ChoiceGroup>
    </FillScreenFrame>
  );
}

export function ActsScreen() {
  const { petition, update } = useFill();
  const acts = useAnswerChecks("acts");
  return (
    <FillScreenFrame pageTitle="What they did">
      <ChoiceGroup
        question
        legend="What have they done?"
        help="Choose every one that applies. You’ll tell what happened in your own words later."
        columns={2}
        check={acts.check}
      >
        {ACT_OPTIONS.map((option) => (
          <CheckTile
            key={option.id}
            label={option.label}
            checked={petition.acts.includes(option.id)}
            onChange={(on) => {
              update({ acts: toggle<ActType>(petition.acts, option.id, on) });
              acts.onBlur();
            }}
          />
        ))}
      </ChoiceGroup>
    </FillScreenFrame>
  );
}

/** Each relationship line in the person's words. The printed form keeps its own wording. */
export const RELATIONSHIP_WORDS: Record<Exclude<Relationship, "">, string> = {
  spouse: "My spouse",
  "former-spouse": "My former spouse",
  "resided-intimate": "We lived together as a couple",
  "child-in-common": "We have a child together",
  dating: "We date, or used to",
  sexual: "We have, or had, a sexual relationship",
  "blood-adoption": "We’re related by blood or adoption",
  marriage: "We’re related by marriage, such as in-laws",
  guardian: "My guardian, now or before",
  ward: "My ward, now or before",
  custodian: "My custodian, now or before",
  foster: "My foster parent, now or before",
  "minor-child-of": "I’m the minor child of someone in one of these",
  "adopted-child": "I adopted their child",
  "not-family": "None of these. They’re not family or household",
};

const NOT_FAMILY_LINES: { id: Exclude<NotFamilyLine, "">; label: string }[] = [
  { id: "stalking", label: "They have stalked me" },
  { id: "sex-offense", label: "They have committed a sex offense against me" },
  { id: "harassment", label: "They have harassed me again and again" },
];

export function RelationshipScreen() {
  const { petition, extras, update, updateExtras } = useFill();
  const relationship = useAnswerChecks("relationship");
  const detail = useAnswerChecks("relationshipDetail");
  return (
    <FillScreenFrame pageTitle="How you know them">
      <ChoiceGroup
        question
        legend="How do you know them?"
        help="Choose the one that fits best. A family or household relationship matters for domestic violence. Stalking, a sex offense and harassment don’t need one."
        columns={2}
        check={relationship.check}
      >
        {RELATIONSHIP_OPTIONS.map((option) => (
          <CheckTile
            key={option.id}
            type="radio"
            name="relationship"
            compact
            label={RELATIONSHIP_WORDS[option.id as Exclude<Relationship, "">] ?? option.label}
            checked={petition.relationship === option.id}
            onChange={() => {
              update({ relationship: option.id });
              relationship.onBlur();
            }}
          >
            {option.detail ? (
              <TextField
                label="They are my"
                help="For example: sister, or former stepfather."
                value={petition.relationshipDetail}
                onChange={(event) => update({ relationshipDetail: event.target.value })}
                onBlur={detail.onBlur}
                check={detail.check}
                tone={detail.tone}
              />
            ) : option.id === "not-family" ? (
              <ChoiceGroup legend="Which fits best?" help="The form says to choose only one.">
                {NOT_FAMILY_LINES.map((line) => (
                  <CheckTile
                    key={line.id}
                    type="radio"
                    name="not-family-line"
                    label={line.label}
                    checked={extras.notFamilyLine === line.id}
                    onChange={() => updateExtras({ notFamilyLine: line.id })}
                  />
                ))}
              </ChoiceGroup>
            ) : null}
          </CheckTile>
        ))}
      </ChoiceGroup>
    </FillScreenFrame>
  );
}

export function OffenseScreen() {
  const { extras, updateExtras } = useFill();
  const offense = useAnswerChecks("offense");
  return (
    <FillScreenFrame pageTitle="Lifetime offense">
      <ChoiceGroup
        question
        legend="Were they convicted of a sex or violent offense against you, and must they register for life?" columns="row"
        help="This is needed only to ask for an order that doesn’t end."
        check={offense.check}
      >
        <CheckTile type="radio" name="offense" label="Yes" checked={extras.lifetimeOffense} onChange={() => updateExtras({ lifetimeOffense: true })} />
        <CheckTile type="radio" name="offense" label="No, or I don’t know" checked={!extras.lifetimeOffense} onChange={() => updateExtras({ lifetimeOffense: false })} />
      </ChoiceGroup>
      {extras.lifetimeOffense ? (
        <div className="flex flex-col gap-6">
          <TextField label="Cause number of that criminal case" value={extras.offenseCauseNumber} onChange={(event) => updateExtras({ offenseCauseNumber: event.target.value })} onBlur={offense.onBlur} />
          <TextField
            label="Court that decided it"
            help="The words before “Court”, such as Marion Superior."
            value={extras.offenseCourt}
            onChange={(event) => updateExtras({ offenseCourt: event.target.value })}
            onBlur={offense.onBlur}
          />
          <TextField label="State" width="medium" value={extras.offenseState} onChange={(event) => updateExtras({ offenseState: event.target.value })} onBlur={offense.onBlur} />
          <TextField label="Date of the conviction" width="medium" value={extras.offenseConvictionDate} onChange={(event) => updateExtras({ offenseConvictionDate: event.target.value })} onBlur={offense.onBlur} />
        </div>
      ) : null}
    </FillScreenFrame>
  );
}
