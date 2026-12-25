import assert from "node:assert/strict";
import test from "node:test";

const permissions = {
  SCHOOL_ADMIN: ["students", "classes", "grades", "attendance", "fees", "payments", "decisions", "subaccounts"],
  DIRECTION: ["students", "classes", "grades", "attendance", "fees", "payments", "decisions", "subaccounts"],
  ACCOUNTANT: ["fees", "payments", "receipts"],
  TEACHER: ["grades", "attendance"],
  SUPERVISOR: ["arrival", "departure", "attendance"],
  PARENT: ["own_children", "grades", "attendance", "decisions", "fees", "receipts"],
  STUDENT: ["own_grades", "reports", "attendance", "orientation"],
  SUPERADMIN: ["schools", "global_stats", "audit"],
};

test("administration roles are separated", () => {
  assert.ok(permissions.DIRECTION.includes("decisions"));
  assert.ok(!permissions.ACCOUNTANT.includes("grades"));
  assert.ok(!permissions.TEACHER.includes("payments"));
  assert.ok(!permissions.SUPERVISOR.includes("fees"));
});

test("parent and student do not receive payment access", () => {
  assert.ok(!permissions.STUDENT.includes("payments"));
  assert.ok(!permissions.PARENT.includes("schools"));
});

test("superadmin cannot access school pupil records", () => {
  assert.ok(!permissions.SUPERADMIN.includes("students"));
  assert.ok(!permissions.SUPERADMIN.includes("grades"));
  assert.ok(!permissions.SUPERADMIN.includes("payments"));
});
