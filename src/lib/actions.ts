"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "./context";
import { serverClient } from "./supabase";
const reason = z
  .string()
  .trim()
  .min(8, "Explain the reason in at least 8 characters.")
  .max(1000);
const uuid = z.uuid();
const base = { target: uuid, reason };
const command = z.discriminatedUnion("operation", [
  z.object({
    ...base,
    operation: z.literal("member_access"),
    payload: z.object({
      organization_id: uuid,
      role: z.enum(["admin", "member", "viewer"]),
      active: z.boolean(),
      expected_role: z.string(),
      expected_active: z.boolean(),
    }),
  }),
  z.object({
    ...base,
    operation: z.literal("business_status"),
    payload: z.object({ active: z.boolean(), expected: z.boolean() }),
  }),
  z.object({
    ...base,
    operation: z.literal("staff_access"),
    payload: z.object({
      email: z.email(),
      role: z.enum([
        "super_admin",
        "operations",
        "support",
        "billing",
        "analyst",
      ]),
      active: z.boolean(),
    }),
  }),
  z.object({
    ...base,
    operation: z.literal("support_reply"),
    payload: z.object({
      status: z.enum(["open", "pending", "closed"]),
      expected: z.enum(["open", "pending", "closed"]),
      body: z.string().max(4000),
    }),
  }),
  z.object({
    ...base,
    operation: z.literal("delivery_cancel"),
    payload: z.object({}),
  }),
  z.object({
    ...base,
    operation: z.literal("privacy_status"),
    payload: z.object({
      status: z.enum(["reviewing", "fulfilled", "rejected"]),
      expected: z.enum(["requested", "reviewing"]),
      completed: z.boolean(),
    }),
  }),
]);
const permissions = {
  member_access: "staff",
  business_status: "business_write",
  staff_access: "staff",
  support_reply: "support_write",
  delivery_cancel: "delivery_write",
  privacy_status: "privacy_write",
};
export async function mutate(
  input: unknown,
): Promise<{ ok: boolean; message: string }> {
  const parsed = command.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0].message };
  const d = parsed.data;
  const { db } = await requirePermission(permissions[d.operation]);
  const { error } = await db.rpc("admin_mutate", {
    operation: d.operation,
    target: d.target,
    payload: d.payload,
    reason: d.reason,
  });
  if (error)
    return {
      ok: false,
      message:
        error.code === "42501"
          ? "Your current role cannot perform this action."
          : error.code === "P0001"
            ? error.message
            : "Action could not be saved. Refresh the record before retrying.",
    };
  revalidatePath("/console", "layout");
  return { ok: true, message: "Change saved and recorded in the audit trail." };
}
export async function signOut() {
  const db = await serverClient();
  await db.auth.signOut({ scope: "local" });
  redirect("/login");
}
