import { test } from "node:test";
import assert from "node:assert/strict";
import { canViewRevenue, isStaffRole } from "../lib/access";
test("only supported staff roles have access, and revenue is admin only", () => {
  assert.equal(isStaffRole("admin"), true);
  assert.equal(isStaffRole("receptionist"), true);
  for (const role of ["manager", "therapist", "", null, undefined])
    assert.equal(isStaffRole(role), false);
  assert.equal(canViewRevenue("admin"), true);
  for (const role of ["receptionist", "", undefined])
    assert.equal(canViewRevenue(role), false);
});
