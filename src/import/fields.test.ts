import { describe, expect, it } from "vitest";
import { caseyPetition, danaPetition, morganPetition, rileyPetition } from "../domain/samples";
import { review, ruleIds } from "../domain/engine";
import { officialFormText } from "./build-fixtures";
import {
  fieldCoverageCount,
  keyFieldCount,
  parseLooseAnchors,
  parseTranscript,
  petitionToRecord,
  recordToPetition,
  transcriptFromPetition,
  RECOGNITION_MIN,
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

  it("reads an official PO-0100 layout for each practice petition", () => {
    for (const petition of [danaPetition, rileyPetition, caseyPetition, morganPetition]) {
      const record = parseTranscript(officialFormText(petition));
      const again = recordToPetition(record, "Uploaded petition", { trackReads: true });
      expect(keyFieldCount(record)).toBeGreaterThanOrEqual(RECOGNITION_MIN);
      expect(again.formRecognized).toBe(true);
      expect(ruleIds(review(again)).sort()).toEqual(ruleIds(review(petition)).sort());
    }
  });

  it("treats an underscore-only official form as unrecognized", () => {
    const record = parseTranscript(
      [
        "COUNTY OF ____",
        "____",
        "Petitioner (Your Name)",
        "____",
        "Respondent (Person to be Restrained)",
        "___ a. I am or have been a victim of domestic or family violence;",
        "___ c. I am or have been a victim of stalking;",
        "How old is the Respondent? ____ years old.",
        "Date of Incident #1: ____",
        "Place of Incident: ____",
        "Description of Incident: ____",
        "_____ a. the Respondent lives in this county.",
        "_____ c. I live in this county.",
      ].join("\n"),
    );
    const petition = recordToPetition(record, "Uploaded petition", { trackReads: true });
    expect(keyFieldCount(record)).toBeLessThan(RECOGNITION_MIN);
    expect(petition.formRecognized).toBe(false);
    expect(ruleIds(review(petition))).toEqual(["form-not-recognized"]);
    expect(review(petition).some((flag) => flag.severity === "likely-denial")).toBe(false);
  });

  it("reads a mark typed over the underscores and a hash on the date", () => {
    const record = parseLooseAnchors(
      [
        "_X_c. I am or have been a victim of stalking;",
        "___a. I am or have been a victim of domestic or family violence;",
        "b. _X_the Respondent has committed stalking against me.",
        "How old is the Respondent? 38 years old.",
        "Date of Incident #1: September 12, 2026, about 7:30 p.m.",
        "Place of Incident: Parking garage of the Eastgate Test Library",
        "Description of Incident: Riley followed me and I was afraid.",
        "{X] the Respondent placed me in fear of physical harm;",
      ].join("\n"),
    );
    expect(record.values.GroundStalking).toBe("yes");
    expect(record.values.GroundDomestic).toBe("no");
    expect(record.values.RelNotFamily).toBe("yes");
    expect(record.values.RespondentAge).toBe("38");
    expect(record.values.Inc1Date).toBe("September 12, 2026");
    expect(record.values.Inc1Time).toContain("7:30");
    expect(record.values.Inc1Place).toContain("Eastgate");
    expect(record.values.ActFear).toBe("yes");
  });

  it("drops a page header that OCR read with a zero in place of O", () => {
    const record = parseTranscript(
      [
        "Date of Incident #1: September 12, 2026",
        "Place of Incident: Parking garage of the Eastgate Test Library",
        "3 0JA-PO-0100 Approved 07/02",
        "Date of Incident #2: September 27, 2026",
        "Place of Incident: 100 block of Example Street",
      ].join("\n"),
    );
    expect(record.values.Inc1Place).toContain("Eastgate");
    expect(record.values.Inc2Place).toContain("Example Street");
    expect(record.values.Inc3Place ?? "").toBe("");
    expect(record.present.has("Inc3Place")).toBe(false);
  });

  it("does not keep scan noise as an incident description", () => {
    const record = parseTranscript(
      [
        "Date of Incident #3:",
        "Description of Incident: fo LT (I DURE RR TN SR Wh SF SR IE I a TT Se",
        "must include your own name if you were present: mE",
      ].join("\n"),
    );
    expect(record.values.Inc3What ?? "").toBe("");
    expect(record.values.Inc3People ?? "").toBe("");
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
