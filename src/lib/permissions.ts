export const roles = [
  "super_admin",
  "operations",
  "support",
  "billing",
  "analyst",
] as const;
export type Role = (typeof roles)[number];
export const roleLabels: Record<Role, string> = {
  super_admin: "Super admin",
  operations: "Operations",
  support: "Support",
  billing: "Billing",
  analyst: "Analyst",
};
const grants: Record<Exclude<Role, "super_admin">, readonly string[]> = {
  operations: [
    "overview",
    "businesses",
    "users",
    "support",
    "deliveries",
    "privacy",
    "audit",
    "system",
    "business_write",
    "support_write",
    "delivery_write",
    "privacy_write",
  ],
  support: ["overview", "businesses", "support", "support_write"],
  billing: ["overview", "businesses", "subscriptions"],
  analyst: ["overview"],
};
export function can(role: Role, permission: string) {
  return role === "super_admin" || grants[role].includes(permission);
}
export const navigation = [
  ["Overview", "/console", "overview"],
  ["Businesses", "/console/businesses", "businesses"],
  ["Users", "/console/users", "users"],
  ["Financial records", "/console/finance", "finance"],
  ["Support inbox", "/console/support", "support"],
  ["Subscriptions", "/console/subscriptions", "subscriptions"],
  ["Email delivery", "/console/deliveries", "deliveries"],
  ["Privacy requests", "/console/privacy", "privacy"],
  ["Staff & roles", "/console/staff", "staff"],
  ["Audit trail", "/console/audit", "audit"],
  ["System", "/console/system", "system"],
] as const;
