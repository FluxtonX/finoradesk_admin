import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { serverClient } from "./supabase";
import { can, roles, type Role } from "./permissions";
export const identity = cache(async () => {
  const db = await serverClient();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user) redirect("/login");
  if (!user.email_confirmed_at) redirect("/access?reason=verify");
  const staff = await db.rpc("admin_identity");
  if (staff.error) redirect("/access?reason=setup");
  if (!staff.data?.active || !roles.includes(staff.data.role))
    redirect("/access");
  return { db, user, role: staff.data.role as Role };
});
export const context = cache(async () => {
  const c = await identity();
  const assurance = await c.db.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assurance.error)
    throw new Error("Could not verify account security. Sign in again.");
  if (assurance.data.currentLevel !== "aal2") redirect("/security");
  return c;
});
export async function requirePermission(permission: string) {
  const c = await context();
  if (!can(c.role, permission)) redirect("/console?denied=1");
  return c;
}
export async function rpc<T>(
  name: string,
  args?: Record<string, unknown>,
): Promise<T> {
  const { db } = await context();
  const { data, error } = await db.rpc(name, args);
  if (error)
    throw new Error(
      error.code === "42501"
        ? "Your permission has changed. Refresh or sign in again."
        : error.code === "PGRST202"
          ? "Administration database setup is required. See admin/README.md."
          : "Could not load platform records. Retry shortly.",
    );
  return data as T;
}
export type Row = Record<
  string,
  string | number | boolean | null | Record<string, unknown>
>;
export type Listing = {
  rows: Row[];
  total: number;
  more?: boolean;
  page: number;
  size: number;
};
export async function list(
  section: string,
  p: { q?: string; page?: string; status?: string; org?: string },
) {
  return rpc<Listing>("admin_list", {
    section,
    search_text: (p.q ?? "").slice(0, 160),
    page_number: Math.max(1, Math.min(100000, Math.floor(Number(p.page) || 1))),
    state_filter: p.status ?? "",
    business_id: p.org || null,
  });
}
