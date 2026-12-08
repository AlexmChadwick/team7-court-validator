import { useEffect, type ReactNode } from "react";
import { RELIEF_GROUPS } from "../../domain/labels";
import type { ReliefId } from "../../domain/types";
import { FORM_ROWS, MAX_ROWS, blankAnimal, blankPhone, type Animal, type Expense, type FormExtras } from "../../form/answers";
import { RELIEF_TOPICS, keepOfferedRelief, offeredRelief, topicsFromRelief, type ReliefTopicId } from "../../form/relief-topics";
import { ChoiceGroup, TextArea, TextField } from "../ui/Field";
import { RepeatList } from "../ui/RepeatList";
import { CheckTile } from "../ui/Tiles";
import { useAnswerChecks } from "./checks";
import { FillScreenFrame, useFill } from "./FillShell";
import { toggle } from "./screens-basics";

/** Each request in the person's words. The printed form keeps its own wording (RELIEF_LABELS). */
export const RELIEF_WORDS: Record<ReliefId, string> = {
  "no-violence-me": "Not hurt, threaten, stalk or sexually assault me",
  "no-violence-family": "Protect people in my family or household too",
  "no-tracking": "Not track me or my household with a device",
  "no-contact": "Not contact, call, bother or harass me",
  "stay-away-me": "Stay away from my home, school, work or another place",
  "stay-away-family": "Stay away from places my family or household go",
  indefinite: "Make the order last with no end date",
  evict: "Make them move out of my home",
  "possession-home": "Let me have the home",
  "possession-vehicle": "Let me have the car or other vehicle",
  "possession-items": "Let me have personal things I need",
  "protect-animal": "Not hurt or take an animal",
  "exclusive-animal": "Let me care for and keep an animal",
  "other-safety": "Something else I need to be safe",
  "parenting-arrangements": "Set when they can see our children",
  "parenting-supervised": "Let them see our children only with someone watching",
  "parenting-deny": "Not let them see our children",
  "attorney-fees": "Pay my lawyer’s fees",
  rent: "Pay the rent",
  mortgage: "Pay the mortgage",
  "child-support": "Pay child support",
  maintenance: "Pay support for me",
  reimburse: "Pay me back for costs I’ve had",
  "other-costs": "Pay the other costs of bringing this case",
  "no-firearms": "Not have guns, ammunition or other deadly weapons",
  "surrender-weapons": "Turn their weapons in to the police",
  "phone-number": "Move a phone number to my own account",
};

const AFTER_HEARING = new Set(RELIEF_GROUPS.find((group) => group.id === "hearing")?.items.map((item) => item.id) ?? []);

/** One request as a check tile, with its follow-up questions inside. Turning it on or off updates paragraph 9. */
function Request({ id, children, description }: { id: ReliefId; children?: ReactNode; description?: string }) {
  const { petition, update } = useFill();
  const relief = useAnswerChecks("relief");
  return (
    <CheckTile
      label={RELIEF_WORDS[id]}
      description={description ?? (AFTER_HEARING.has(id) ? "A judge can order this only after a hearing." : undefined)}
      checked={petition.relief.includes(id)}
      onChange={(on) => {
        update({ relief: toggle<ReliefId>(petition.relief, id, on) });
        relief.onBlur();
      }}
    >
      {children}
    </CheckTile>
  );
}

export function SafetyScreen() {
  const { extras, updateExtras } = useFill();
  const relief = useAnswerChecks("relief");
  const details = useAnswerChecks("reliefDetails");
  const offered = offeredRelief(extras);
  return (
    <FillScreenFrame pageTitle="Safety orders">
      <ChoiceGroup
        question
        legend="What should the order tell them to do?"
        help="Choose every one you want the judge to consider. A judge may order these right away, unless harassment is your only reason."
        check={relief.check ?? details.check}
      >
        <Request id="no-violence-me" />
        <Request id="no-contact" />
        <Request id="no-tracking" />
        <Request id="stay-away-me">
          <TextField label="What kind of place" help="For example: my work, or my school." value={extras.stayAwayPlaceType} onChange={(event) => updateExtras({ stayAwayPlaceType: event.target.value })} />
          <TextField
            label="Where it is"
            help="The form is public. If they don’t know where this place is, talk with an advocate before you write it."
            value={extras.stayAwayAddress}
            onChange={(event) => updateExtras({ stayAwayAddress: event.target.value })}
          />
        </Request>
        {offered.includes("indefinite") ? <Request id="indefinite" description="Because they must register for life as an offender." /> : null}
        <Request id="other-safety">
          <TextArea label="What else you need" rows={3} value={extras.otherSafety} onChange={(event) => updateExtras({ otherSafety: event.target.value })} />
        </Request>
      </ChoiceGroup>
    </FillScreenFrame>
  );
}

export function FamilyScreen() {
  const { petition, extras, update, updateExtras } = useFill();
  const people = useAnswerChecks("protectedPeople");
  return (
    <FillScreenFrame pageTitle="Family and household">
      <ChoiceGroup
        question
        legend="Does anyone else need protection?"
        help="People in your family or household. Anyone you don’t name here isn’t protected by the order."
        check={people.check}
      >
        <Request id="no-violence-family">
          <TextArea
            label="Their names"
            help="List them on the Confidential Form, PO-0104, too."
            rows={2}
            value={extras.familyNames}
            onChange={(event) => updateExtras({ familyNames: event.target.value })}
            onBlur={people.onBlur}
          />
          <TextField
            label="How many people besides you?"
            help="Not printed on the form. One order can protect up to 9 people in your household."
            width="short"
            inputMode="numeric"
            value={petition.protectedPeopleCount}
            onChange={(event) => update({ protectedPeopleCount: event.target.value })}
            onBlur={people.onBlur}
          />
        </Request>
        <Request id="stay-away-family">
          <TextArea
            label="Places they go"
            help="For example: a home, a school or a workplace."
            rows={2}
            value={extras.familyPlaces}
            onChange={(event) => updateExtras({ familyPlaces: event.target.value })}
          />
        </Request>
      </ChoiceGroup>
    </FillScreenFrame>
  );
}

export function TopicsScreen() {
  const { petition, extras, update, updateExtras } = useFill();
  // Requests from an earlier visit, a sample or an upload turn their topics on, so none of them is hidden.
  useEffect(() => {
    const implied = topicsFromRelief(petition.relief).filter((topic) => !extras.reliefTopics.includes(topic));
    if (implied.length > 0) updateExtras({ reliefTopics: [...extras.reliefTopics, ...implied] });
  }, [petition.relief, extras.reliefTopics, updateExtras]);
  const set = (topic: ReliefTopicId, on: boolean) => {
    const reliefTopics = toggle<ReliefTopicId>(extras.reliefTopics, topic, on);
    updateExtras({ reliefTopics });
    if (!on) update({ relief: keepOfferedRelief(petition.relief, { ...extras, reliefTopics }) });
  };
  return (
    <FillScreenFrame pageTitle="What applies to you">
      <ChoiceGroup question legend="Do any of these apply to you?" help="Choose all that fit. You’ll only be asked about what matters for you." columns={2}>
        {RELIEF_TOPICS.map((topic) => (
          <CheckTile key={topic.id} label={topic.label} checked={extras.reliefTopics.includes(topic.id)} onChange={(on) => set(topic.id, on)} />
        ))}
      </ChoiceGroup>
    </FillScreenFrame>
  );
}

function AnimalList({ animals, idPrefix, onChange }: { animals: Animal[]; idPrefix: string; onChange: (animals: Animal[]) => void }) {
  return (
    <RepeatList
      items={animals}
      itemLabel={(index) => `Animal ${index + 1}`}
      blank={blankAnimal}
      onChange={onChange}
      addLabel="Add another animal"
      max={MAX_ROWS.animals}
      formRows={FORM_ROWS.animals}
      overflowNote="an attached page, Attachment 9(a)"
      firstFieldId={(index) => `${idPrefix}-${index}-name`}
      render={(animal, index, set) => (
        <>
          <TextField id={`${idPrefix}-${index}-name`} label="Name" help="For example: Max." value={animal.name} onChange={(event) => set({ ...animal, name: event.target.value })} />
          <TextField label="Age and kind of animal" help="For example: 9-year-old dog." value={animal.ageType} onChange={(event) => set({ ...animal, ageType: event.target.value })} />
          <TextField label="Size and breed" help="For example: large black lab." value={animal.sizeBreed} onChange={(event) => set({ ...animal, sizeBreed: event.target.value })} />
          <TextField label="Color and how it looks" help="For example: black, pink collar." value={animal.color} onChange={(event) => set({ ...animal, color: event.target.value })} />
        </>
      )}
    />
  );
}

const EXPENSES: { key: "medical" | "counseling" | "shelter" | "repair"; label: string }[] = [
  { key: "medical", label: "Medical bills" },
  { key: "counseling", label: "Counseling" },
  { key: "shelter", label: "Shelter" },
  { key: "repair", label: "Fixing or replacing damaged things" },
];

const TOPIC_TITLES: Record<ReliefTopicId, string> = {
  home: "What should happen with your home?",
  children: "What do you want for your children?",
  animals: "What should happen with your pets or animals?",
  weapons: "What about their weapons?",
  things: "What should happen with your car or things?",
  money: "What costs should they pay?",
  phone: "What about your phone plan?",
};

function TopicRequests({ topic }: { topic: ReliefTopicId }) {
  const { petition, extras, updateExtras } = useFill();
  const set = (patch: Partial<FormExtras>) => updateExtras(patch);
  const setExpense = (key: (typeof EXPENSES)[number]["key"], patch: Partial<Expense>) => set({ [key]: { ...extras[key], ...patch } });
  switch (topic) {
    case "home": {
      const ownersAsked = petition.relief.includes("evict") || petition.relief.includes("possession-home");
      return (
        <>
          <Request id="evict">
            <TextField
              label="Address of the home"
              help="The form is public. If they don’t know this address, talk with an advocate before you write it."
              value={extras.evictAddress}
              onChange={(event) => set({ evictAddress: event.target.value })}
            />
          </Request>
          <Request id="possession-home">
            <TextField label="Address of the home" value={extras.possessionHomeAddress} onChange={(event) => set({ possessionHomeAddress: event.target.value })} />
          </Request>
          {ownersAsked ? (
            <TextArea
              label="Everyone who owns the home or signed the lease"
              rows={2}
              value={extras.residenceOwners}
              onChange={(event) => set({ residenceOwners: event.target.value })}
            />
          ) : null}
          <Request id="rent" />
          <Request id="mortgage" />
        </>
      );
    }
    case "children":
      return (
        <>
          <Request id="parenting-arrangements" />
          <Request id="parenting-supervised" />
          <Request id="parenting-deny" />
          <Request id="child-support" />
        </>
      );
    case "animals":
      return (
        <>
          <Request id="protect-animal">
            <AnimalList idPrefix="protect-animal" animals={extras.protectAnimals} onChange={(protectAnimals) => set({ protectAnimals })} />
          </Request>
          <Request id="exclusive-animal">
            <AnimalList idPrefix="exclusive-animal" animals={extras.exclusiveAnimals} onChange={(exclusiveAnimals) => set({ exclusiveAnimals })} />
          </Request>
        </>
      );
    case "weapons":
      return (
        <>
          <Request id="no-firearms" />
          <Request id="surrender-weapons">
            <RepeatList
              items={extras.weapons}
              itemLabel={(index) => `Weapon ${index + 1}`}
              blank={() => ""}
              onChange={(weapons) => set({ weapons })}
              addLabel="Add another weapon"
              max={MAX_ROWS.weapons}
              formRows={FORM_ROWS.weapons}
              overflowNote="an attached page, Attachment 9(b)"
              firstFieldId={(index) => `weapon-${index}`}
              render={(weapon, index, setItem) => (
                <TextField id={`weapon-${index}`} label="What it is" help="It’s okay if you don’t know every detail." value={weapon} onChange={(event) => setItem(event.target.value)} />
              )}
            />
          </Request>
        </>
      );
    case "things":
      return (
        <>
          <Request id="possession-vehicle">
            <TextField label="Describe the vehicle" help="For example: year, color, make and model." value={extras.vehicle} onChange={(event) => set({ vehicle: event.target.value })} />
          </Request>
          <Request id="possession-items">
            <TextArea label="Which things?" rows={2} value={extras.personalItems} onChange={(event) => set({ personalItems: event.target.value })} />
          </Request>
        </>
      );
    case "money":
      return (
        <>
          <Request id="reimburse">
            <p className="m-0 text-small">The form says to give the amount for each one, and bring proof of it to the hearing.</p>
            {EXPENSES.map((expense) => (
              <CheckTile key={expense.key} label={expense.label} checked={extras[expense.key].on} onChange={(on) => setExpense(expense.key, { on })}>
                <TextField
                  label="Amount in dollars"
                  width="medium"
                  inputMode="decimal"
                  value={extras[expense.key].amount}
                  onChange={(event) => setExpense(expense.key, { amount: event.target.value })}
                />
              </CheckTile>
            ))}
          </Request>
          <Request id="attorney-fees" />
          <Request id="maintenance" />
          <Request id="other-costs">
            <TextField label="Amount in dollars" width="medium" inputMode="decimal" value={extras.otherCostsAmount} onChange={(event) => set({ otherCostsAmount: event.target.value })} />
          </Request>
        </>
      );
    case "phone":
      return (
        <Request id="phone-number">
          <RepeatList
            items={extras.phones}
            itemLabel={(index) => `Phone ${index + 1}`}
            blank={blankPhone}
            onChange={(phones) => set({ phones })}
            addLabel="Add another phone"
            max={MAX_ROWS.phones}
            formRows={FORM_ROWS.phones}
            overflowNote="an attached page"
            firstFieldId={(index) => `phone-${index}-number`}
            render={(phone, index, setItem) => (
              <>
                <TextField id={`phone-${index}-number`} label="Phone number and who uses it" value={phone.numberUser} onChange={(event) => setItem({ ...phone, numberUser: event.target.value })} />
                <TextField label="Phone company" value={phone.provider} onChange={(event) => setItem({ ...phone, provider: event.target.value })} />
                <TextField label="Who the account is in now" value={phone.accountHolder} onChange={(event) => setItem({ ...phone, accountHolder: event.target.value })} />
              </>
            )}
          />
          <p className="m-0 text-small">The form says the phone company’s usual rules for a new account still apply, and you’d pay for it.</p>
        </Request>
      );
  }
}

export function TopicScreen() {
  const { screen } = useFill();
  const details = useAnswerChecks("reliefDetails");
  const topic = screen.topic;
  if (!topic) return null;
  return (
    <FillScreenFrame pageTitle={TOPIC_TITLES[topic]}>
      <ChoiceGroup question legend={TOPIC_TITLES[topic]} help="Choose what you want the judge to order." check={details.check}>
        <TopicRequests topic={topic} />
      </ChoiceGroup>
    </FillScreenFrame>
  );
}
