import { requirePermission } from "@/lib/context";
import { Heading, Notice } from "@/components/ui";
export default async function System() {
  await requirePermission("system");
  const config = [
    [
      "Admin authentication",
      "Hosted Supabase · same user identities · separate app cookies",
    ],
    [
      "MFA",
      "Required for every platform role at application and database layers",
    ],
    [
      "Business web app",
      process.env.NEXT_PUBLIC_BUSINESS_URL ||
        "https://finoredesk-web.vercel.app",
    ],
    [
      "Administrative database",
      "Migration 018 · role checks on every read and mutation",
    ],
    [
      "Web email",
      "Existing Resend worker, signed callbacks and hosted scheduler",
    ],
    [
      "Mobile email",
      "Legacy implementation; separate from the web delivery queue",
    ],
    [
      "Web subscriptions",
      "Existing Stripe ledger; signed provider events control status",
    ],
    [
      "Native subscriptions",
      "Legacy entitlement ledger; not rewritten by this app",
    ],
  ];
  return (
    <>
      <Heading
        title="The systems behind the service."
        description="Integration boundaries and operational handover."
      />
      <section className="panel">
        <h2>Platform configuration</h2>
        <dl className="summary">
          {config.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      <Notice>
        This page describes configured boundaries. It does not probe external
        provider health or expose credentials. Check the business app’s
        deployment and provider dashboards for live integration status.
      </Notice>
      <div className="two-columns">
        <section className="panel">
          <h2>Operational checks</h2>
          <ul>
            <li>
              Check queued emails against scheduler execution and provider
              events.
            </li>
            <li>Investigate ambiguous email outcomes before any resend.</li>
            <li>
              Manage actual Stripe changes through the provider and verify
              signed events.
            </li>
            <li>
              Review retention and ownership before fulfilling privacy requests.
            </li>
            <li>
              Keep at least two trusted super admins with independent
              authenticators.
            </li>
          </ul>
        </section>
        <section className="panel">
          <h2>Deployment boundary</h2>
          <p>
            The admin app deploys independently from the business web app. Both
            use the same hosted Supabase project.
          </p>
          <p>
            Changing backend data can affect web and mobile. Mobile source and
            assets remain frozen. This application does not deploy code, apply
            migrations at startup or modify provider credentials.
          </p>
        </section>
      </div>
    </>
  );
}
