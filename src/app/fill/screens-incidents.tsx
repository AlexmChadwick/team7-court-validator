import { useEffect, useRef } from "react";
import { checksAt } from "../../form/placement";
import { FORM_ROWS } from "../../form/answers";
import { Button } from "../ui/Button";
import { CheckOk } from "../ui/Check";
import { ChoiceGroup, TextArea, TextField } from "../ui/Field";
import { AlertIcon, DoneIcon, TodoIcon } from "../ui/icons";
import { CheckTile } from "../ui/Tiles";
import { useAnswerChecks, wordCount } from "./checks";
import { FillScreenFrame, useFill } from "./FillShell";

/** The form takes up to eight incidents here; past three they go on an attached page. */
export const MAX_INCIDENTS = 8;

const INCIDENT_ANSWERS = ["incident.date", "incident.time", "incident.place", "incident.description", "incident.people"] as const;

/** Adds an incident and opens its first screen once the store has made it. */
function useAddIncident() {
  const { petition, addIncident, go } = useFill();
  const pending = useRef(false);
  const count = petition.incidents.length;
  useEffect(() => {
    if (!pending.current) return;
    pending.current = false;
    const newest = petition.incidents[count - 1];
    if (newest) go(`incident/${newest.id}/when`);
  }, [count, petition.incidents, go]);
  return count >= MAX_INCIDENTS
    ? null
    : () => {
        pending.current = true;
        addIncident();
      };
}

export function IncidentsScreen() {
  const { petition, checks, go, removeIncident } = useFill();
  const add = useAddIncident();
  const firstIncident = petition.incidents[0];
  // Checks about the incidents as a set, such as "Stalking needs at least two incidents". Their Fix this opens
  // this screen, so they show here, above the list they are about.
  const overview = useAnswerChecks("incidents");
  return (
    <FillScreenFrame
      pageTitle="What happened"
      title="What happened?"
      lead={`Tell about each time on its own. For each one you’ll say when and where, what they did or said, and who was there. The form has room for ${FORM_ROWS.incidents}; more go on an attached page.`}
      onContinue={firstIncident ? () => go(`incident/${firstIncident.id}/when`) : undefined}
      endExtra={
        add ? (
          <Button variant="tonal" onClick={add}>
            Add another incident
          </Button>
        ) : null
      }
    >
      {overview.check}
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {petition.incidents.map((incident, index) => {
          const started = [incident.date, incident.place, incident.description].some((text) => text.trim());
          const toFix = INCIDENT_ANSWERS.reduce((sum, answer) => sum + checksAt(checks, answer, incident.id).length, 0);
          const summary = [incident.date.trim(), incident.place.trim()].filter(Boolean).join(", ") || (started ? "Started" : "Not started yet");
          return (
            <li key={incident.id} className="flex flex-wrap items-center gap-4 rounded-sheet bg-surface-low px-6 py-5">
              {toFix > 0 ? <AlertIcon tone="soft" size={24} /> : started ? <DoneIcon size={24} /> : <TodoIcon size={24} />}
              <div className="flex min-w-0 flex-1 flex-col">
                <h2 className="m-0 text-body font-bold">Incident {index + 1}</h2>
                <p className="m-0 truncate text-small text-surface-on-variant">
                  {summary}
                  {toFix > 0 ? <span className="font-bold text-danger-strong">{`, ${toFix} to fix`}</span> : null}
                </p>
              </div>
              <div className="flex gap-1">
                <Button variant="text" size="md" onClick={() => go(`incident/${incident.id}/when`)} aria-label={`${started ? "Change" : "Start"} incident ${index + 1}`}>
                  {started ? "Change" : "Start"}
                </Button>
                {petition.incidents.length > 1 ? (
                  <Button
                    variant="text"
                    size="md"
                    aria-label={`Remove incident ${index + 1}`}
                    onClick={() => {
                      if (!started || window.confirm(`Remove incident ${index + 1} and what you wrote about it?`)) removeIncident(incident.id);
                    }}
                  >
                    Remove
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </FillScreenFrame>
  );
}

export function IncidentWhenScreen() {
  const { screen, petition, updateIncident } = useFill();
  const incident = petition.incidents.find((item) => item.id === screen.incidentId);
  const id = screen.incidentId ?? "";
  const date = useAnswerChecks("incident.date", id);
  const time = useAnswerChecks("incident.time", id);
  const place = useAnswerChecks("incident.place", id);
  if (!incident) return null;
  return (
    <FillScreenFrame pageTitle="When and where" title="When and where did it happen?">
      <TextField
        label="Date"
        help="For example: March 3, 2026. If you only know the month, say so."
        width="medium"
        value={incident.date}
        onChange={(event) => updateIncident(id, { date: event.target.value })}
        onBlur={date.onBlur}
        check={date.check}
        tone={date.tone}
      />
      <TextField
        label="Time of day"
        help="For example: about 5:40 p.m. Leave it blank if you don’t know."
        width="medium"
        value={incident.timeOfDay}
        onChange={(event) => updateIncident(id, { timeOfDay: event.target.value })}
        onBlur={time.onBlur}
        check={time.check}
        tone={time.tone}
      />
      <TextField
        label="Place"
        help="A city and the kind of place is enough, such as “outside my work in Bloomington.” The form is public, so leave out an address you keep private."
        value={incident.place}
        onChange={(event) => updateIncident(id, { place: event.target.value })}
        onBlur={place.onBlur}
        check={place.check}
        tone={place.tone}
      />
    </FillScreenFrame>
  );
}

/** Checks a story while typing once it is long enough to judge; a short one waits until the person leaves it. */
const LIVE_AFTER_WORDS = 15;

export function IncidentWhatScreen() {
  const { screen, petition, updateIncident, go } = useFill();
  const incident = petition.incidents.find((item) => item.id === screen.incidentId);
  const id = screen.incidentId ?? "";
  const live = wordCount(incident?.description ?? "") >= LIVE_AFTER_WORDS;
  const what = useAnswerChecks("incident.description", id, { live });
  if (!incident) return null;
  const when = [incident.date.trim(), incident.place.trim()].filter(Boolean).join(", ");
  const clear = what.shown && what.count === 0 && incident.description.trim() !== "";
  return (
    <FillScreenFrame pageTitle="What they did or said">
      {when ? (
        <p className="-mt-2 mb-5 inline-flex min-h-9 items-center gap-2 self-start rounded-pill bg-surface-mid pl-3.5 pr-1.5 text-caption">
          {when}
          <Button variant="text" size="md" className="min-h-8 px-2.5" onClick={() => go(`incident/${id}/when`)}>
            Change
          </Button>
        </p>
      ) : null}
      <TextArea
        question
        label="What did they do or say?"
        help="Tell it in your own words, the way you’d tell a friend. Include how it affected you. You don’t need legal words."
        value={incident.description}
        onChange={(event) => updateIncident(id, { description: event.target.value })}
        onBlur={what.onBlur}
        tone={what.tone ?? (clear ? "ok" : undefined)}
        check={what.check ?? (clear ? <CheckOk key="clear">This says clearly what happened.</CheckOk> : undefined)}
      />
      <p className="m-0 text-small text-surface-on-variant">
        Only write what really happened; you’ll sign this under oath. Before AI checks it, we take out names, addresses and phone numbers.
      </p>
    </FillScreenFrame>
  );
}

export function IncidentWhoScreen() {
  const { screen, petition, updateIncident } = useFill();
  const incident = petition.incidents.find((item) => item.id === screen.incidentId);
  const id = screen.incidentId ?? "";
  const people = useAnswerChecks("incident.people", id);
  const add = useAddIncident();
  if (!incident) return null;
  const last = petition.incidents[petition.incidents.length - 1]?.id === id;
  const secondhand = incident.presence === "someone-else" || incident.presence === "unsure";
  return (
    <FillScreenFrame
      pageTitle="Who was there"
      title="Who was there?"
      endExtra={
        last && add ? (
          <Button variant="tonal" onClick={add}>
            Add another incident
          </Button>
        ) : null
      }
    >
      <TextField
        label="People who were there"
        help="Include your own name if you were there."
        value={incident.peoplePresent}
        onChange={(event) => updateIncident(id, { peoplePresent: event.target.value })}
        onBlur={people.onBlur}
        check={people.check}
        tone={people.tone}
      />
      <ChoiceGroup legend="Did you see it happen yourself?">
        <CheckTile type="radio" name={`${id}-presence`} label="Yes, I was there" checked={incident.presence === "i-was-there"} onChange={() => updateIncident(id, { presence: "i-was-there" })} />
        <CheckTile
          type="radio"
          name={`${id}-presence`}
          label="No, someone else saw it or told me"
          checked={incident.presence === "someone-else"}
          onChange={() => updateIncident(id, { presence: "someone-else" })}
        />
        <CheckTile type="radio" name={`${id}-presence`} label="Not sure" checked={incident.presence === "unsure"} onChange={() => updateIncident(id, { presence: "unsure" })} />
      </ChoiceGroup>
      {secondhand ? (
        <CheckTile
          label="I’ll attach a sworn statement (affidavit) from the person who saw it"
          description="The court’s instructions say that person may also have to come to court."
          checked={incident.affidavit}
          onChange={(affidavit) => updateIncident(id, { affidavit })}
        />
      ) : null}
    </FillScreenFrame>
  );
}

export function KnowledgeScreen() {
  const { petition, update } = useFill();
  const knowledge = useAnswerChecks("knowledge");
  const pick = (value: typeof petition.knowledge) => {
    update({ knowledge: value });
    knowledge.onBlur();
  };
  return (
    <FillScreenFrame pageTitle="How you know">
      <ChoiceGroup question legend="How do you know what happened?" help="When you sign the petition, you swear that what it says is true." check={knowledge.check}>
        <CheckTile type="radio" name="knowledge" label="I saw it or went through it myself" checked={petition.knowledge === "personal"} onChange={() => pick("personal")} />
        <CheckTile
          type="radio"
          name="knowledge"
          label="Someone told me, and I believe them"
          description="If this is the only way you know, the form says to attach sworn statements from people who know the facts."
          checked={petition.knowledge === "information-belief"}
          onChange={() => pick("information-belief")}
        />
        <CheckTile type="radio" name="knowledge" label="Some of each" checked={petition.knowledge === "both"} onChange={() => pick("both")} />
      </ChoiceGroup>
    </FillScreenFrame>
  );
}
