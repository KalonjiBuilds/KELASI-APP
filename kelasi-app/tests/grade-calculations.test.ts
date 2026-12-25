import assert from "node:assert/strict";
import test from "node:test";
import { averageGradePercentage, gradePercentage } from "../lib/grade-calculations";

test("grade percentages use each course maximum and ignore kindergarten appreciations", () => {
  assert.equal(gradePercentage({ value: 15, maxPoints: 20 }), 75);
  assert.equal(gradePercentage({ value: null, maxPoints: 20 }), null);
  assert.equal(averageGradePercentage([
    { value: 15, maxPoints: 20 },
    { value: 8, maxPoints: 10 },
    { value: null, maxPoints: 10 },
  ]), 77.5);
  assert.equal(averageGradePercentage([{ value: null, maxPoints: 10 }]), null);
});
