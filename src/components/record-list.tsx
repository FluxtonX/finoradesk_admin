import Link from "next/link";
import { list, requirePermission, type Row } from "@/lib/context";
import { can } from "@/lib/permissions";
import { Heading, Notice, Badge, date, money, Pagination } from "./ui";
import { ActionForm } from "./action-form";
export type Params = {
  q?: string;
  status?: string;
  page?: string;
  org?: string;
};
type Column = [
  key: string,
  label: string,
  format?: "date" | "money" | "status" | "boolean",
];
export const configs: Record<
  string,
  {
    title: string;
    description: string;
    columns: Column[];
    statuses?: string[];
    note?: string;
  }
> = {
  businesses: {
    title: "Every business, together.",
    description:
      "Find businesses and inspect their shared web and mobile workspace.",
    columns: [
      ["name", "Business"],
      ["status", "Access", "status"],
      ["members", "Members"],
      ["plan", "Web plan"],
      ["subscription_status", "Subscription", "status"],
      ["created_at", "Joined", "date"],
    ],
    statuses: ["active", "suspended"],
  },
  users: {
    title: "The people behind the businesses.",
    description: "Registered accounts and their active business memberships.",
    columns: [
      ["email", "Account"],
      ["name", "Name"],
      ["status", "Email", "status"],
      ["businesses", "Memberships"],
      ["last_sign_in_at", "Last sign-in", "date"],
      ["created_at", "Registered", "date"],
    ],
    statuses: ["verified", "unverified"],
    note: "Business memberships and platform staff roles are separate. Assign platform permissions in Staff & roles.",
  },
  support: {
    title: "A little help, at the right time.",
    description: "Read and respond to support requests from every business.",
    columns: [
      ["subject", "Subject"],
      ["business", "Business"],
      ["status", "Status", "status"],
      ["created_at", "Opened", "date"],
    ],
    statuses: ["open", "pending", "closed"],
  },
  legacy_subscriptions: {
    title: "Native / legacy subscriptions.",
    description:
      "The shared subscription ledger used by the current mobile implementation.",
    columns: [
      ["business", "Business"],
      ["plan_id", "Plan"],
      ["status", "Status", "status"],
      ["provider", "Provider"],
      ["valid_until", "Valid until", "date"],
    ],
    statuses: ["trialing", "active", "past_due", "cancelled"],
    note: "This is the legacy entitlement ledger. Test and store-pending records are not evidence of verified App Store or Google Play purchases. Provider state is not changed here.",
  },
  subscriptions: {
    title: "Subscriptions, in view.",
    description:
      "Confirmed web subscription records from the shared provider ledger.",
    columns: [
      ["business", "Business"],
      ["plan_id", "Plan"],
      ["status", "Status", "status"],
      ["cancel_at_period_end", "Cancels at period end", "boolean"],
      ["current_period_end", "Period ends", "date"],
      ["stripe_subscription_id", "Stripe subscription"],
    ],
    statuses: ["active", "trialing", "past_due", "canceled", "unconfigured"],
    note: "This view does not modify prices or charge customers. Use Stripe for provider billing changes; signed webhooks remain authoritative. Native/legacy subscriptions are separate from this web ledger.",
  },
  deliveries: {
    title: "Follow every delivery.",
    description:
      "Invoice and reminder delivery states from the web email worker.",
    columns: [
      ["recipient", "Recipient"],
      ["business", "Business"],
      ["kind", "Type"],
      ["status", "State", "status"],
      ["attempts", "Attempts"],
      ["created_at", "Queued", "date"],
    ],
    statuses: [
      "queued",
      "processing",
      "accepted",
      "delivered",
      "failed",
      "needs_review",
      "cancelled",
      "bounced",
      "complained",
    ],
    note: "Accepted means the provider accepted the request; delivered means a recipient mail server accepted it. Needs review may have sent: investigate the provider message ID before taking further action. Legacy mobile email is separate.",
  },
  privacy: {
    title: "Handle data with care.",
    description:
      "Track business export and deletion requests through review and resolution.",
    columns: [
      ["business", "Business"],
      ["kind", "Request"],
      ["status", "Status", "status"],
      ["created_at", "Requested", "date"],
    ],
    statuses: ["requested", "reviewing", "fulfilled", "rejected"],
    note: "Status tracking does not perform an export or deletion. Record fulfillment only after the approved handling process is complete, with an evidence reference.",
  },
  staff: {
    title: "The right access for every role.",
    description:
      "Only super admins can assign, change or revoke platform staff permissions.",
    columns: [
      ["email", "Account"],
      ["role", "Role"],
      ["status", "Access", "status"],
      ["created_at", "Updated", "date"],
    ],
    statuses: ["active", "revoked"],
  },
  audit: {
    title: "Every decision leaves a trail.",
    description:
      "Administrative actions, reasons and before/after state. Financial record inspection is logged.",
    columns: [
      ["action", "Action"],
      ["actor", "Staff account"],
      ["reason", "Reason"],
      ["target_id", "Target"],
      ["created_at", "Recorded", "date"],
    ],
  },
  invoices: {
    title: "Invoice records.",
    description: "Read saved customer invoices across businesses.",
    columns: [
      ["number", "Invoice"],
      ["business", "Business"],
      ["customer", "Customer snapshot"],
      ["status", "State", "status"],
      ["total_cents", "Total AUD", "money"],
      ["due_date", "Due", "date"],
    ],
    statuses: ["draft", "issued", "void"],
    note: "Administrative inspection is audited. Financial corrections use the existing business workflows and preserve issued snapshots.",
  },
  expenses: {
    title: "Expense records.",
    description: "Read saved business expenses.",
    columns: [
      ["description", "Expense"],
      ["business", "Business"],
      ["status", "Payment", "status"],
      ["total_cents", "Total AUD", "money"],
      ["transaction_date", "Date", "date"],
    ],
    statuses: ["paid", "unpaid", "unknown"],
  },
  payments: {
    title: "Recorded payments.",
    description:
      "Inspect user-recorded invoice payments. These are not bank-verified deposits.",
    columns: [
      ["business", "Business"],
      ["amount_cents", "Amount AUD", "money"],
      ["reference", "Reference"],
      ["status", "Method"],
      ["payment_date", "Payment date", "date"],
    ],
  },
  contacts: {
    title: "Business contacts.",
    description: "Inspect customer and supplier contact records.",
    columns: [
      ["name", "Name"],
      ["business", "Business"],
      ["status", "Type", "status"],
      ["email", "Email"],
      ["phone", "Phone"],
      ["archived", "Archived", "boolean"],
    ],
    statuses: ["customer", "supplier"],
  },
};
function cell(r: Row, [key, , format]: Column) {
  const v = r[key];
  if (format === "status") return <Badge value={v} />;
  if (format === "date") return date(v);
  if (format === "money") return money(v);
  if (format === "boolean") return v ? "Yes" : "No";
  return v === null || v === undefined || v === "" ? "—" : String(v);
}
export async function RecordList({
  section,
  params,
}: {
  section: string;
  params: Params;
}) {
  const permission =
    section === "legacy_subscriptions"
      ? "subscriptions"
      : ["invoices", "expenses", "payments", "contacts"].includes(section)
        ? "finance"
        : section;
  const c = await requirePermission(permission),
    config = configs[section],
    r = await list(section, params),
    base = `/console/${permission === "finance" ? "finance/" + section : section}`;
  return (
    <>
      <Heading title={config.title} description={config.description} />
      {["subscriptions", "legacy_subscriptions"].includes(section) && (
        <nav className="tabs" aria-label="Subscription sources">
          <Link
            className={`button ${section === "subscriptions" ? "" : "secondary"}`}
            href="/console/subscriptions"
          >
            Web · Stripe
          </Link>
          <Link
            className={`button ${section === "legacy_subscriptions" ? "" : "secondary"}`}
            href="/console/legacy_subscriptions"
          >
            Native / legacy
          </Link>
        </nav>
      )}
      {permission === "finance" && (
        <nav className="tabs" aria-label="Financial record types">
          {["invoices", "expenses", "payments", "contacts"].map((s) => (
            <Link
              className={`button ${s === section ? "" : "secondary"}`}
              key={s}
              href={`/console/finance/${s}${params.org ? "?org=" + encodeURIComponent(params.org) : ""}`}
            >
              {s[0].toUpperCase() + s.slice(1)}
            </Link>
          ))}
        </nav>
      )}
      {config.note && <Notice>{config.note}</Notice>}
      {section === "staff" && (
        <section className="panel" style={{ marginBottom: 24 }}>
          <h2>Assign or update a staff account</h2>
          <p className="muted">
            Use an existing verified Supabase account. Every staff role requires
            MFA. Your own access must be changed by a different super admin.
          </p>
          <div className="role-grid">
            {[
              [
                "Super admin",
                "All implemented administration permissions, including staff and financial inspection.",
              ],
              [
                "Operations",
                "Business suspension, users, support, delivery, privacy and audit.",
              ],
              ["Support", "Business directory and support conversations."],
              ["Billing", "Business directory and web subscription records."],
              ["Analyst", "Aggregate platform overview only."],
            ].map(([name, desc]) => (
              <div key={name}>
                <strong>{name}</strong>
                <p>{desc}</p>
              </div>
            ))}
          </div>
          <details>
            <summary>Manage staff access</summary>
            <ActionForm
              operation="staff_access"
              target="00000000-0000-4000-8000-000000000000"
            />
          </details>
        </section>
      )}
      <section className="panel list-panel">
        <form className="filters">
          <label className="search-field">
            <span>Search {section}</span>
            <input
              name="q"
              defaultValue={params.q}
              placeholder={`Search ${section}…`}
              autoComplete="off"
              maxLength={160}
            />
          </label>
          {config.statuses && (
            <label>
              Status
              <select name="status" defaultValue={params.status ?? ""}>
                <option value="">All statuses</option>
                {config.statuses.map((s) => (
                  <option key={s} value={s}>
                    {s.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
          )}
          {params.org && <input type="hidden" name="org" value={params.org} />}
          <button className="button secondary">Search</button>
          <Link className="text-link" href={base}>
            Clear filters
          </Link>
        </form>
        {params.org && (
          <Notice>
            Showing business {params.org}.{" "}
            <Link href={`/console/businesses/${params.org}`}>
              Open business details
            </Link>
          </Notice>
        )}
        {r.rows.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {config.columns.map(([, label]) => (
                    <th key={label}>{label}</th>
                  ))}
                  <th>
                    <span className="sr-only">Details</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {r.rows.map((row) => (
                  <tr key={String(row.id)}>
                    {config.columns.map((column, i) => (
                      <td key={column[0]} data-label={column[1]}>
                        {i === 0 &&
                        (section === "businesses" ||
                          section === "support" ||
                          section === "users") ? (
                          <Link
                            className="record-link"
                            href={`/console/${section}/${row.id}`}
                          >
                            {cell(row, column)}
                          </Link>
                        ) : (
                          cell(row, column)
                        )}
                      </td>
                    ))}
                    <td>
                      {["deliveries", "privacy", "staff", "audit"].includes(
                        section,
                      ) && (
                        <details className="row-details">
                          <summary>Details</summary>
                          <div className="detail-popover">
                            {section === "deliveries" && (
                              <>
                                <p>
                                  <strong>Delivery ID</strong>
                                  <br />
                                  {String(row.id)}
                                </p>
                                <p>
                                  Provider message:{" "}
                                  {String(row.message_id ?? "Not accepted yet")}
                                </p>
                                {row.last_error && (
                                  <p>{String(row.last_error)}</p>
                                )}
                                {row.status === "queued" &&
                                  can(c.role, "delivery_write") && (
                                    <ActionForm
                                      operation="delivery_cancel"
                                      target={String(row.id)}
                                    />
                                  )}
                              </>
                            )}
                            {section === "privacy" && (
                              <>
                                <p>Request ID: {String(row.id)}</p>
                                {["requested", "reviewing"].includes(
                                  String(row.status),
                                ) &&
                                  can(c.role, "privacy_write") && (
                                    <ActionForm
                                      operation="privacy_status"
                                      target={String(row.id)}
                                      current={String(row.status)}
                                    />
                                  )}
                              </>
                            )}
                            {section === "staff" && (
                              <ActionForm
                                operation="staff_access"
                                target={String(row.id)}
                                email={String(row.email)}
                                role={String(row.role)}
                                active={row.active === true}
                              />
                            )}{" "}
                            {section === "audit" && (
                              <pre>{JSON.stringify(row.details, null, 2)}</pre>
                            )}
                          </div>
                        </details>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            <div className="empty-symbol">↗</div>
            <h2>
              {params.q || params.status
                ? "No matching records."
                : "Nothing here yet."}
            </h2>
            <p className="muted">
              {params.q || params.status
                ? "Try a different search or clear the filters."
                : "Actual platform records will appear here as they are created."}
            </p>
          </div>
        )}
        <Pagination {...r} base={base} params={params} />
      </section>
    </>
  );
}
