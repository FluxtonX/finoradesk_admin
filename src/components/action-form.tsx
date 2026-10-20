"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { mutate } from "@/lib/actions";
import { roles, roleLabels } from "@/lib/permissions";
import { Notice } from "./ui";
export function ActionForm({
  operation,
  target,
  current = "",
  active = true,
  email = "",
  role = "support",
  org = "",
}: {
  org?: string;
  operation:
    | "member_access"
    | "business_status"
    | "staff_access"
    | "support_reply"
    | "delivery_cancel"
    | "privacy_status";
  target: string;
  current?: string;
  active?: boolean;
  email?: string;
  role?: string;
}) {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState<{ ok: boolean; message: string } | null>(
      null,
    ),
    [confirm, setConfirm] = useState(false),
    [privacyStatus, setPrivacyStatus] = useState("reviewing");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    const d = new FormData(e.currentTarget);
    let payload: Record<string, unknown> = {};
    if (operation === "member_access")
      payload = {
        organization_id: org,
        role: String(d.get("member_role")),
        active: d.get("member_active") === "true",
        expected_role: role,
        expected_active: active,
      };
    if (operation === "business_status")
      payload = { active: !active, expected: active };
    if (operation === "staff_access")
      payload = {
        email: String(d.get("email")),
        role: String(d.get("role")),
        active: d.get("active") === "true",
      };
    if (operation === "support_reply")
      payload = {
        status: String(d.get("status")),
        body: String(d.get("body")),
        expected: current,
      };
    if (operation === "privacy_status")
      payload = {
        status: String(d.get("status")),
        expected: current,
        completed: d.get("completed") === "on",
      };
    try {
      const r = await mutate({
        operation,
        target,
        payload,
        reason: String(d.get("reason")),
      });
      setResult(r);
      if (r.ok) {
        setConfirm(false);
        router.refresh();
      }
    } catch {
      setResult({
        ok: false,
        message:
          "The action could not be completed. Your access may have changed. Refresh before retrying.",
      });
    } finally {
      setBusy(false);
    }
  }
  const label =
    operation === "member_access"
      ? "Update membership"
      : operation === "business_status"
        ? active
          ? "Suspend business"
          : "Reactivate business"
        : operation === "staff_access"
          ? "Save staff access"
          : operation === "support_reply"
            ? "Save response"
            : operation === "privacy_status"
              ? "Update request"
              : "Cancel queued email";
  return (
    <form onSubmit={submit} className="form-stack action-form">
      {operation === "member_access" && (
        <>
          <label>
            Business role
            <select name="member_role" defaultValue={role}>
              <option value="admin">Admin</option>
              <option value="member">Member</option>
              <option value="viewer">Viewer</option>
            </select>
          </label>
          <label>
            Membership access
            <select
              name="member_active"
              defaultValue={active ? "true" : "false"}
            >
              <option value="true">Active</option>
              <option value="false">Revoked</option>
            </select>
          </label>
        </>
      )}
      {operation === "staff_access" && (
        <>
          <label>
            Verified account email
            <input
              name="email"
              type="email"
              defaultValue={email}
              required
              maxLength={254}
            />
          </label>
          <label>
            Platform role
            <select name="role" defaultValue={role}>
              {roles.map((r) => (
                <option key={r} value={r}>
                  {roleLabels[r]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Access
            <select name="active" defaultValue={active ? "true" : "false"}>
              <option value="true">Active</option>
              <option value="false">Revoked</option>
            </select>
          </label>
        </>
      )}
      {operation === "support_reply" && (
        <>
          <label>
            Ticket status
            <select name="status" defaultValue={current}>
              <option>open</option>
              <option>pending</option>
              <option>closed</option>
            </select>
          </label>
          <label>
            Reply to business
            <textarea
              name="body"
              rows={5}
              maxLength={4000}
              placeholder="This reply will be visible in the business support conversation."
            />
          </label>
        </>
      )}
      {operation === "privacy_status" && (
        <>
          <label>
            Request status
            <select
              name="status"
              value={privacyStatus}
              onChange={(e) => setPrivacyStatus(e.target.value)}
            >
              <option value="reviewing">Reviewing</option>
              <option value="fulfilled">Fulfilled</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
          {privacyStatus === "fulfilled" && (
            <label className="check">
              <input type="checkbox" name="completed" required />
              The actual export or deletion has been completed and verified
              through the approved handling process.
            </label>
          )}
          <small>
            This updates tracking only. It does not export or delete business
            data.
          </small>
        </>
      )}
      {operation === "business_status" && (
        <Notice>
          {active
            ? "Suspension blocks business access through the shared database, disables reminders and cancels queued emails. An email already processing may still complete. Stripe billing is unchanged; review it separately."
            : "Reactivation restores existing membership access. Cancelled emails and reminders do not restart automatically."}
        </Notice>
      )}
      {operation === "delivery_cancel" && (
        <Notice>
          Only an email still queued can be cancelled. Messages already
          processing, accepted or delivered cannot be recalled.
        </Notice>
      )}
      <label>
        {operation === "privacy_status"
          ? "Outcome, reason and evidence reference"
          : "Reason for this action"}
        <textarea
          name="reason"
          rows={3}
          minLength={operation === "privacy_status" ? 20 : 8}
          maxLength={1000}
          required
          placeholder="Record a clear reason for the audit trail."
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={confirm}
          onChange={(e) => setConfirm(e.target.checked)}
          required
        />
        I have reviewed this change and want to apply it.
      </label>
      {result && <Notice error={!result.ok}>{result.message}</Notice>}
      <button
        className={`button ${operation === "business_status" && active ? "danger" : ""}`}
        disabled={busy || !confirm}
      >
        {busy ? "Saving…" : label}
      </button>
    </form>
  );
}
