import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { rpc, requirePermission, type Row } from "@/lib/context";
import { can } from "@/lib/permissions";
import { Heading, Badge, date } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
export default async function Business({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const c = await requirePermission("businesses"),
    r = await rpc<{
      business: Row;
      members: Row[];
      invoices: number;
      expenses: number;
      contacts: number;
      receipts: number;
      subscription: Row | null;
    }>("admin_business", { target: id }),
    b = r.business;
  return (
    <>
      <Heading
        title={String(b.name)}
        description="Business details and access across the shared platform."
      >
        <Link className="button secondary" href="/console/businesses">
          All businesses
        </Link>
      </Heading>
      <div className="stats-grid">
        {[
          ["Invoices", r.invoices],
          ["Expenses", r.expenses],
          ["Contacts", r.contacts],
          ["Receipts", r.receipts],
        ].map(([label, n]) => (
          <article className="panel metric" key={label}>
            <span className="metric-label">{label}</span>
            <strong className="metric-value">
              {Number(n).toLocaleString()}
            </strong>
          </article>
        ))}
      </div>
      <div className="two-columns">
        <section className="panel">
          <div className="section-heading">
            <h2>Business details</h2>
            <Badge value={b.active ? "active" : "suspended"} />
          </div>
          <dl className="summary">
            {[
              ["Business ID", b.id],
              ["ABN", b.abn ?? "Not supplied"],
              ["Address", b.address || "Not supplied"],
              ["Timezone", b.timezone],
              ["GST registered", b.gst_registered ? "Yes" : "No"],
              ["Reporting preference", b.reporting_basis],
              ["Joined", date(b.created_at)],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <dt>{String(label)}</dt>
                <dd>{String(value)}</dd>
              </div>
            ))}
          </dl>
          {can(c.role, "finance") && (
            <div className="actions">
              <Link
                className="button secondary"
                href={`/console/finance/invoices?org=${id}`}
              >
                Inspect financial records
              </Link>
              <Link
                className="button secondary"
                href={`/console/finance/contacts?org=${id}`}
              >
                Inspect contacts
              </Link>
            </div>
          )}
          {can(c.role, "support") && (
            <Link className="text-link" href={`/console/support?org=${id}`}>
              View support conversations →
            </Link>
          )}
        </section>
        <section className="panel">
          <h2>Business access</h2>
          {can(c.role, "business_write") ? (
            <ActionForm
              key={String(b.active)}
              operation="business_status"
              target={id}
              active={b.active === true}
            />
          ) : (
            <p className="muted">
              Your role can inspect this business. Operations staff and super
              admins manage access.
            </p>
          )}
        </section>
      </div>
      {can(c.role, "users") && (
        <section className="panel">
          <h2>Business members</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Business role</th>
                  <th>Access</th>
                </tr>
              </thead>
              <tbody>
                {r.members.map((m) => (
                  <tr key={String(m.id)}>
                    <td>{String(m.email ?? m.id)}</td>
                    <td>{String(m.role)}</td>
                    <td>
                      <Badge value={m.active ? "active" : "revoked"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {r.subscription && (
        <section className="panel">
          <h2>Web subscription</h2>
          <p>
            {String(r.subscription.plan_id ?? "No plan")} ·{" "}
            <Badge value={r.subscription.status} />
          </p>
          <p className="muted">
            Period ends {date(r.subscription.current_period_end)} · Provider
            record{" "}
            {String(r.subscription.stripe_subscription_id ?? "Not connected")}
          </p>
          <Link href={`/console/subscriptions?org=${id}`} className="text-link">
            Inspect subscription →
          </Link>
        </section>
      )}
    </>
  );
}
