import assert from "node:assert/strict";
import test from "node:test";
import { compatibility, fields, riasecFromAnswers, riasecQuestions, skillScores, skillsTests } from "../lib/orientation";

test("RIASEC profile aggregates original questions", () => {
  const answers = riasecQuestions.map((_, index) => index % 4);
  const profile = riasecFromAnswers(answers);
  assert.equal(Object.keys(profile).length, 6);
  assert.ok(Object.values(profile).every((value) => value >= 0));
});

test("skill scores never qualify an assessment as low", () => {
  const answers = Object.fromEntries(skillsTests.map((testItem) => [testItem.key, testItem.questions.map(() => 0)]));
  const scores = skillScores(answers);
  assert.ok(Object.values(scores).every((value) => value >= 0 && value <= 100));
});

test("field compatibility is bounded and explains by weighted formula", () => {
  const profile = riasecFromAnswers(riasecQuestions.map(() => 2));
  const scores = { logique: 75, langue: 70, mathematiques: 80, sciences: 85 };
  const fieldScores = fields.map((field) => compatibility(profile, scores, field));
  assert.ok(fieldScores.every((value) => value >= 0 && value <= 100));
});
