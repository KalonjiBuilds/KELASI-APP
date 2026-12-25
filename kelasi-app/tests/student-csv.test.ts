import assert from "node:assert/strict";
import test from "node:test";
import { parseStudentCsv } from "../lib/student-csv";

test("CSV import accepts reordered French headers and semicolon delimiters", () => {
  const result = parseStudentCsv("Classe;Nom;Matricule;Prénom\r\n1re A;Mukendi;KLS-001;Alain\r\n");

  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.rows, [{
    line: 2,
    firstName: "Alain",
    lastName: "Mukendi",
    enrollment: "KLS-001",
    className: "1re A",
  }]);
});

test("CSV import parses quoted delimiters and escaped quotes", () => {
  const result = parseStudentCsv('prénom,nom,matricule,classe\nJean,"Mukendi, ""Junior""",KLS-002,"1re, A"\n');

  assert.deepEqual(result.errors, []);
  assert.equal(result.rows[0]?.lastName, 'Mukendi, "Junior"');
  assert.equal(result.rows[0]?.className, "1re, A");
});

test("CSV import reports malformed data and enforces the byte limit", () => {
  assert.match(parseStudentCsv('prénom,nom,matricule,classe\n"Alain,Mukendi,KLS-003,1re A').errors[0] ?? "", /guillemets/);
  assert.match(parseStudentCsv(`prénom,nom,matricule,classe\n${"a".repeat(1_000_000)}`).errors[0] ?? "", /1 Mo/);
});
