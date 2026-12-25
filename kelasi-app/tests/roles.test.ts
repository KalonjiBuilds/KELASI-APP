import assert from "node:assert/strict";
import test from "node:test";
import { homePathForRole } from "../lib/roles";

test("each account role has its own space landing page", () => {
  assert.equal(homePathForRole("SUPERADMIN"), "/admin");
  assert.equal(homePathForRole("SCHOOL_ADMIN"), "/ecole");
  assert.equal(homePathForRole("DIRECTION"), "/ecole");
  assert.equal(homePathForRole("ACCOUNTANT"), "/ecole");
  assert.equal(homePathForRole("TEACHER"), "/ecole");
  assert.equal(homePathForRole("SUPERVISOR"), "/ecole");
  assert.equal(homePathForRole("PARENT"), "/famille");
  assert.equal(homePathForRole("STUDENT"), "/famille");
});

test("unknown roles are sent to login", () => {
  assert.equal(homePathForRole("UNKNOWN"), "/login");
});
