import { describe, expect, it } from "vitest";
import { danaPetition, morganPetition } from "../domain/samples";
import { review, ruleIds } from "../domain/engine";
import {
  fieldCoverageCount,
  parseLooseAnchors,
  parseTranscript,
  petitionToRecord,
  recordToPetition,
  transcriptFromPetition,
} from "./fields";

function comparable(petition: ReturnType<typeof recordToPetition>) {
  return {
    ...petition,
    practiceLabel: "",
    incidents: petition.incidents.map(({ id: _id, ...incident }) => incident),
  };
}

describe("PO-0100 field mapping", () => {
  it("maps every catalog field and round-trips Dana and Morgan", () => {
    expect(fieldCoverageCount().mapped).toBeGreaterThan(70);
    for (const petition of [danaPetition, morganPetition]) {
      const again = recordToPetition(petitionToRecord(petition));
      expect(comparable(again)).toEqual(comparable({ ...petition, practiceLabel: "" }));
      expect(ruleIds(review(again)).sort()).toEqual(ruleIds(review(petition)).sort());
    }
  });

  it("reads section labels from a printed transcript", () => {
    const record = parseTranscript(transcriptFromPetition(danaPetition));
    const petition = recordToPetition(record);
    expect(ruleIds(review(petition)).sort()).toEqual(ruleIds(review(danaPetition)).sort());
  });

  it("reads official checkbox anchors without inventing a ground", () => {
    const record = parseLooseAnchors(
      "[X] c. I am or have been a victim of stalking\nDate of Incident: March 3, 2026\nPlace of Incident: Bus stop in Indianapolis",
    );
    expect(record.values.GroundStalking).toBe("yes");
    expect(record.values.GroundDomestic).toBeUndefined();
    expect(record.values.Inc1Date).toContain("March 3, 2026");
    expect(record.values.Inc1Place).toContain("Bus stop");
  });
});
