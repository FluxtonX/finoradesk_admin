import { describe, it, expect } from "vitest";
import { can, navigation, roles } from "./permissions";
describe("platform staff permissions", () => {
  it("gives super admins every supported permission", () => {
    for (const [, , p] of navigation) expect(can("super_admin", p)).toBe(true);
  });
  it("isolates staff specialisms", () => {
    expect(can("support", "support_write")).toBe(true);
    for (const p of [
      "finance",
      "staff",
      "business_write",
      "subscriptions",
      "users",
    ])
      expect(can("support", p)).toBe(false);
    expect(can("billing", "subscriptions")).toBe(true);
    expect(can("billing", "support_write")).toBe(false);
    expect(can("operations", "business_write")).toBe(true);
    expect(can("operations", "finance")).toBe(false);
    expect(can("analyst", "businesses")).toBe(false);
  });
  it("has a stable explicit role catalogue", () =>
    expect(roles).toHaveLength(5));
});
