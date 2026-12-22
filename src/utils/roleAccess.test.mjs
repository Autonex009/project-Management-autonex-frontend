import test from "node:test";
import assert from "node:assert/strict";
import { usesLegacySelfEval } from "./roleAccess.js";

const CASES = [
  ["HR", "hr", true],
  ["Human Resources", "hr", true],
  ["Developer", "employee", true],
  ["Software Developer", "employee", true],
  ["Project Manager", "pm", true],
  ["Program Manager", "pm", true],
  ["PM", "pm", true],
  ["Team Lead", "team_lead", false],
  ["Annotator/ Reviewer", "employee", false],
  ["Quality Analyst", "employee", false],
  ["Reviewer", "employee", false],
  [null, "pm", true],
  [null, "hr", true],
  [null, "team_lead", false],
  [null, "employee", false],
];

test("usesLegacySelfEval matches designation and role rules", () => {
  for (const [designation, role, expected] of CASES) {
    assert.equal(
      usesLegacySelfEval({ designation, role }),
      expected,
      `Expected ${designation}/${role} -> ${expected}`,
    );
  }
});
