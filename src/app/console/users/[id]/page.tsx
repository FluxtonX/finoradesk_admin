import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { rpc, requirePermission, type Row } from "@/lib/context";
import { can } from "@/lib/permissions";
import { Heading, Badge, date, Notice } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
export default async function User({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const c = await requirePermission("users"),
    r = await rpc<{
      id: string;
      email: string;
      name: string;
      verified: boolean;
      created_at: string;
      last_sign_in_at: string;
      memberships: Row[];
    }>("admin_user", { target: id });
  return (
    <>
      <Heading title={r.name || r.email} description={r.email}>
        <Link className="button secondary" href="/console/users">
          All users
        </Link>
      </Heading>
      <section className="panel">
        <h2>Account details</h2>
        <dl className="summary">
          <div>
            <dt>Account ID</dt>
            <dd>{id}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>
              <Badge value={r.verified ? "verified" : "unverified"} />
            </dd>
          </div>
          <div>
            <dt>Registered</dt>
            <dd>{date(r.created_at)}</dd>
          </div>
          <div>
            <dt>Last sign-in</dt>
            <dd>{date(r.last_sign_in_at)}</dd>
          </div>
        </dl>
      </section>
      <Notice>
        Membership changes apply through the shared database to both apps.
        Business owners retain ownership; ownership transfer follows a separate
        approved process. Platform staff permissions are managed separately.
      </Notice>
      <section className="panel">
        <h2>Business memberships</h2>
        {r.memberships.length ? (
          r.memberships.map((m) => (
            <article className="membership" key={String(m.organization_id)}>
              <div className="section-heading">
                <div>
                  <Link
                    className="record-link"
                    href={`/console/businesses/${m.organization_id}`}
                  >
                    {String(m.business)}
                  </Link>
                  <p className="muted">
                    {String(m.role)} · business{" "}
                    {m.business_active ? "active" : "suspended"}
                  </p>
                </div>
                <Badge value={m.active ? "active" : "revoked"} />
              </div>
              {can(c.role, "staff") &&
                m.role !== "owner" &&
                id !== c.user.id && (
                  <details>
                    <summary>Manage membership</summary>
                    <ActionForm
                      operation="member_access"
                      target={id}
                      org={String(m.organization_id)}
                      role={String(m.role)}
                      active={m.active === true}
                    />
                  </details>
                )}
            </article>
          ))
        ) : (
          <p className="muted">No business memberships.</p>
        )}
      </section>
    </>
  );
}
