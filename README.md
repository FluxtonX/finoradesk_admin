# Finoredesk platform administration

Independent Next.js app at `FinoraDesk/admin/`, alongside `web/` and the frozen `finoradesk/` mobile source. It uses the same hosted Supabase project and existing shared business records. No Docker or startup migrations.

## Run locally

Use Node 22.x. From `admin/`:

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the existing hosted project. Local address: **http://localhost:3200**. Public settings were copied into an ignored `.env.local` in the owner's workspace; no provider secrets are needed by the admin runtime.

## Hosted database activation

The implementation is not activated simply by starting this app. Apply the reviewed migration **`../supabase/migrations/202610200018_platform_administration.sql`** explicitly in the correct hosted project's Supabase **SQL Editor**. Run the whole file in one SQL Editor run, which executes it as a single transaction (the file has no `begin`/`commit` of its own, so migration tools can also wrap it). Migration `202612010020_low_audit_fixes.sql` (bounded admin listing counts and member-access seat checks) applies after 019 and is likewise not applied. It depends on the existing foundation/invoicing/expense/administration, web billing and web delivery migrations (001/002/003/006/012/013, with existing email provider migrations retained). It does **not** require pending operating metrics/reviews migrations 014/015. Never reset the database or indiscriminately deploy all pending migrations.

Migration 018 creates private staff/audit tables and narrowly scoped authenticated RPCs. It preserves legacy platform staff as Support roles, requires MFA for the old platform endpoints too, and changes no native source or financial totals. An authenticated business owner never becomes platform staff automatically.

On 20 October 2026, the available Supabase CLI account returned **403** for linked database query access. Migration 018 was therefore **not applied remotely**. A read-only Auth admin lookup found the owner-specified first admin email did not exist. No user account, password, staff assignment or verification state was created/changed during implementation.

## First super admin

The owner selected `admin@finoradesk.com`. Do not put its password in source, example environment files, SQL, tests or documentation. Use a new private password of at least 12 characters because the earlier proposed password was shared in conversation.

1. In Supabase **Authentication → Users**, provision the designated account through the project's approved account creation/verification process. Ensure its email is verified. This app intentionally offers no public admin signup and does not manufacture mailbox verification.
2. After migration 018, run this explicitly in the hosted SQL Editor as the project owner:

```sql
select public.admin_bootstrap('admin@finoradesk.com');
```

Alternatively set the server-only service key in ignored local configuration for the bootstrap command and run `npm run setup:super-admin -- admin@finoradesk.com`. The bootstrap RPC is service-role only and stops once an active super admin exists. The runtime uses the user's session, not the service key.

3. Sign in at `/login`. Enrol/verify an authenticator at `/security`. An existing account authenticator can be used. All platform roles require MFA both in the application and at the database boundary.
4. Add another trusted verified account in **Staff & roles**. Self-demotion/revocation is blocked; a separate super admin must change your access. Authenticator loss recovery requires the project owner's established identity verification process, not a bypass in this app.

## Independent deployment

Deploy `admin/` as a **separate Vercel project**, with Root Directory set to `admin` if deploying the whole parent workspace, or `.` if using an admin-only repository. It is not included in the existing web-only Git repository. No new remote repository or deployment was created by this implementation.

Set only public Supabase settings plus `NEXT_PUBLIC_ADMIN_URL` and `NEXT_PUBLIC_BUSINESS_URL`. Do not copy Stripe, email, Cron or service-role secrets into public settings. Runtime database operations use the operator's verified user session.

In hosted Supabase **Authentication → URL Configuration → Redirect URLs**, add the exact admin recovery callback for the chosen deployment and development origin:

- `https://YOUR-ADMIN-HOST/auth/callback?next=/password`
- `http://localhost:3200/auth/callback?next=/password`

Keep existing business web and native callbacks and Site URL intact. Password recovery uses PKCE; open the email in the browser that requested it. MFA is preserved before changing a password. Shared Auth email delivery is separate from the Resend invoice worker.

## Roles

| Role        | Permissions                                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Super admin | Every implemented administration page/action, staff access, business memberships and audited financial record inspection              |
| Operations  | Business/user directories, business suspension/reactivation, support, email cancellation, privacy tracking, audit, system information |
| Support     | Aggregate overview, business directory/details and business-visible support conversation/status updates                               |
| Billing     | Aggregate overview, business directory and web/native legacy subscription ledgers                                                     |
| Analyst     | Aggregate overview only                                                                                                               |

Roles are fixed, tested specialisms. Custom per-permission role creation is not implemented. Database rules are authoritative even when the UI hides a link. Removing staff access invalidates subsequent admin operations without waiting for a JWT role refresh.

## Operational scope

- Overview: actual business/user/subscription/support/email/privacy counts; 30-day signups and invoicing activity. These are not bank balances, forecasts or verified MRR.
- Businesses: bounded/searchable/filterable directory, membership/details/counts; suspend/reactivate access shared by both apps. Suspension cancels queued web emails and disables reminder schedules; processing email may already complete. Reactivation does not silently restart reminders. Stripe billing must be reviewed separately.
- Users: verified/unverified account directory and membership details. Super admins can update/revoke existing non-owner memberships with stale-state checks. Owner transfer, account deletion, password setting for another user and impersonation are deliberately separate operations, not shortcuts around financial ownership.
- Financial records: super admin inspection of invoices, expenses, recorded payments and contacts, optionally scoped to a business. Reads are audited. No rewriting issued snapshots, fabricating payments or silently correcting ledgers. Receipt counts are visible; private receipt binaries are not exposed across tenants by this app.
- Support: complete saved conversation, business-visible replies and open/pending/closed status, with reason and current-status checks. A reply is saved in the app; it does not claim a separate email notification.
- Subscriptions: authoritative saved web Stripe ledger and separate legacy/native ledger. Read only. Native test/store-pending entries are not confirmed store purchases. Stripe's verified events remain the billing source; this app does not directly charge, refund or alter provider prices.
- Email: queue/status/recipient/provider-message/error inspection; cancel only still-queued jobs. Accepted is not delivered. Ambiguous outcomes, bounces and complaints cannot be blindly retried or unsuppressed here. Existing worker and signed callbacks remain unchanged.
- Privacy: review/reject/record verified external fulfillment with evidence reference; terminal outcomes cannot be silently reopened. A status update never exports or deletes data.
- Staff: assign/change/revoke an existing verified account, with explicit confirmation, reasons, self-change protection and serialized last-super-admin checks. No first-signup election.
- Audit: append-only application access to staff/biz/member/support/delivery/privacy changes plus user/business/financial inspection, with reasons and before/after state. Private tables are inaccessible to browser clients. Hosted database administrators remain a separate trust boundary.
- System: integration boundaries and operating instructions. It does not assert live provider health, ship mobile/web code or expose credentials.

## Verification

```sh
npm run test
npm run typecheck
npm run format:check
npm run build
npm run test:browser
```

Database security tests execute the actual SQL in isolated PGlite PostgreSQL, without Docker. Browser tests use a local test-only Supabase adapter, exercise desktop/mobile and cannot send messages to hosted providers. There are no demo records in the runtime. Actual hosted role/MFA acceptance remains a separate step after explicit migration/account provisioning and deployment.
