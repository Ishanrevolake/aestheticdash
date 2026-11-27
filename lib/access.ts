export type StaffRole = "admin" | "receptionist";
export function isStaffRole(role: unknown): role is StaffRole {
  return role === "admin" || role === "receptionist";
}
export function canViewRevenue(role: unknown) {
  return role === "admin";
}
