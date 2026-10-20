import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { rpc, requirePermission, type Row } from "@/lib/context";
import { Heading, Badge, date } from "@/components/ui";
import { ActionForm } from "@/components/action-form";
export default async function Ticket({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  await requirePermission("support");
  const r = await rpc<{ ticket: Row; business: string; messages: Row[] }>(
    "admin_ticket",
    { target: id },
  );
  return (
    <>
      <Heading title={String(r.ticket.subject)} description={r.business}>
        <Link className="button secondary" href="/console/support">
          Back to inbox
        </Link>
      </Heading>
      <div className="two-columns">
        <section className="panel">
          <div className="section-heading">
            <h2>Conversation</h2>
            <Badge value={r.ticket.status} />
          </div>
          {r.messages.map((m) => (
            <article
              className={`message ${m.staff ? "from-staff" : ""}`}
              key={String(m.id)}
            >
              <div>
                <strong>
                  {m.staff ? "Platform staff" : "Business member"}
                </strong>
                <small>{date(m.created_at)}</small>
              </div>
              <p>{String(m.body)}</p>
            </article>
          ))}
        </section>
        <section className="panel">
          <h2>Respond and update</h2>
          <p className="muted">
            Replies appear in the business support conversation. This action
            does not send a separate email notification.
          </p>
          <ActionForm
            key={String(r.ticket.status)}
            operation="support_reply"
            target={id}
            current={String(r.ticket.status)}
          />
        </section>
      </div>
    </>
  );
}
