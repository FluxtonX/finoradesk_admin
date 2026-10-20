import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  Users,
  CreditCard,
  MessagesSquare,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { rpc, context } from "@/lib/context";
import { can } from "@/lib/permissions";
import { Heading, Notice, date } from "@/components/ui";
export default async function Overview({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string; password?: string }>;
}) {
  const c = await context(),
    p = await searchParams,
    r = await rpc<Record<string, number | string>>("admin_overview");
  const stats = [
    [
      "Businesses",
      r.businesses,
      `${r.active_businesses} active businesses`,
      Building2,
    ],
    [
      "Registered users",
      r.users,
      `${r.signups_30d} signed up in the last 30 days`,
      Users,
    ],
    [
      "Active subscriptions",
      r.active_subscriptions,
      "Web subscription records",
      CreditCard,
    ],
    [
      "Open support tickets",
      r.open_tickets,
      "Open and pending conversations",
      MessagesSquare,
    ],
  ] as const;
  return (
    <>
      <Heading
        title="The platform, in perspective."
        description="A clear view of the businesses and people you support."
      />
      {p.denied && (
        <Notice error>Your role does not have access to that section.</Notice>
      )}
      {p.password && <Notice>Password updated successfully.</Notice>}
      <section className="welcome">
        <div>
          <p className="eyebrow">ONE PLATFORM. EVERY BUSINESS.</p>
          <h2>Keep good business moving.</h2>
          <p>Shared operations for the Finoredesk web and mobile apps.</p>
        </div>
        <div className="welcome-art">
          <Building2 size={78} strokeWidth={1} />
          <span className="art-dot" />
        </div>
      </section>
      <div className="stats-grid">
        {stats.map(([label, value, note, Icon]) => (
          <article className="panel metric" key={label}>
            <span className="metric-label">
              <Icon size={17} />
              {label}
            </span>
            <strong className="metric-value">
              {Number(value).toLocaleString()}
            </strong>
            <small>{note}</small>
          </article>
        ))}
      </div>
      <div className="two-columns">
        <section className="panel">
          <h2>Needs your attention</h2>
          <p className="muted">Open the relevant queue to investigate.</p>
          {[
            [
              "Support conversations",
              r.open_tickets,
              "/console/support",
              "support",
              MessagesSquare,
            ],
            [
              "Email outcomes to review",
              r.email_needs_review,
              "/console/deliveries?status=needs_review",
              "deliveries",
              Mail,
            ],
            [
              "Email failures / suppression",
              r.email_failed,
              "/console/deliveries",
              "deliveries",
              Mail,
            ],
            [
              "Privacy requests",
              r.privacy_pending,
              "/console/privacy",
              "privacy",
              ShieldCheck,
            ],
          ].map(([label, count, href, permission, Icon]) =>
            can(c.role, String(permission)) ? (
              <Link
                className="attention-row"
                key={String(label)}
                href={String(href)}
              >
                <span>
                  {typeof Icon !== "string" && typeof Icon !== "number" ? (
                    <Icon size={18} />
                  ) : null}
                  {String(label)}
                </span>
                <strong>{Number(count)}</strong>
                <ArrowUpRight size={17} />
              </Link>
            ) : null,
          )}
        </section>
        <section className="panel">
          <h2>Platform activity</h2>
          <div className="summary">
            <div>
              <span>Businesses issuing invoices · 30 days</span>
              <strong>{r.active_invoicing_30d}</strong>
            </div>
            <div>
              <span>Cancelled web subscriptions</span>
              <strong>{r.cancelled_subscriptions}</strong>
            </div>
            <div>
              <span>Figures refreshed</span>
              <strong>{date(r.generated_at)}</strong>
            </div>
          </div>
          <Notice>
            Subscription figures come from saved provider events. Revenue and
            bank balances are not inferred from customer invoices.
          </Notice>
          <Link className="text-link" href="/password">
            Change your password <ArrowUpRight size={15} />
          </Link>
        </section>
      </div>
    </>
  );
}
