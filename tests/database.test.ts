import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { can, roles } from "../src/lib/permissions";
let db: PGlite,
  org: string,
  invoice: string,
  ticket: string,
  request: string,
  delivery: string;
const root = "10000000-0000-4000-8000-000000000001",
  outsider = "10000000-0000-4000-8000-000000000002",
  second = "10000000-0000-4000-8000-000000000003";
async function actor(id = root, aal = "aal2") {
  await db.exec("set role authenticated");
  await db.query(
    "select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.aal',$2,false)",
    [id, aal],
  );
}
async function mutate(
  operation: string,
  target: string,
  payload: unknown,
  reason = "Verified administrative action in isolated test",
) {
  return db.query("select public.admin_mutate($1,$2,$3,$4)", [
    operation,
    target,
    JSON.stringify(payload),
    reason,
  ]);
}
async function listing(
  section: string,
  q = "",
  page = 1,
  status = "",
  business: string | null = null,
) {
  return (
    await db.query<{
      r: { rows: Record<string, unknown>[]; total: number; page: number };
    }>("select public.admin_list($1,$2,$3,$4,$5) as r", [
      section,
      q,
      page,
      status,
      business,
    ])
  ).rows[0].r;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;grant usage on schema auth to authenticated,service_role;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,created_at timestamptz default now(),last_sign_in_at timestamptz);
 create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key,name text,bucket_id text,owner_id text,metadata jsonb);create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('aal',coalesce(current_setting('request.jwt.claim.aal',true),'aal1'))$$;
 insert into auth.users(id,email,email_confirmed_at) values('${root}','root@example.test',now()),('${outsider}','outsider@example.test',now()),('${second}','second@example.test',now());`);
  for (const file of [
    "202610140001_foundation.sql",
    "202610140002_invoicing.sql",
    "202610140003_expenses_receipts_import.sql",
    "202610140006_administration.sql",
    "202610150012_web_billing.sql",
    "202610150013_web_delivery.sql",
    "202610160016_web_resend.sql",
    "202610160017_web_delivery_finish.sql",
    "202610200018_platform_administration.sql",
    "202610200019_web_commercial_enforcement.sql",
    "202612010020_low_audit_fixes.sql",
  ])
    await db.exec(await readFile(`../supabase/migrations/${file}`, "utf8"));
  await db.exec(`grant usage on schema public to service_role;`);
  await actor(outsider);
  org = (
    await db.query<{ id: string }>(
      "select public.create_organization('Test business',null,true) as id",
    )
  ).rows[0].id;
  const contact = (
    await db.query<{ id: string }>(
      "insert into public.contacts(organization_id,type,name,email) values($1,'customer','Test customer','recipient@example.test') returning id",
      [org],
    )
  ).rows[0].id;
  invoice = (
    await db.query<{ id: string }>(
      `select public.save_invoice($1,null,$2,current_date,current_date+7,'[{"description":"Service","quantity":"1","unit_cents":10000,"tax_mode":"exclusive"}]') as id`,
      [org, contact],
    )
  ).rows[0].id;
  await db.query("select public.issue_invoice($1,$2)", [org, invoice]);
  ticket = (
    await db.query<{ id: string }>(
      "select public.create_ticket($1,'Test issue','Please help') as id",
      [org],
    )
  ).rows[0].id;
  request = (
    await db.query<{ id: string }>(
      "select public.request_privacy_action($1,'export') as id",
      [org],
    )
  ).rows[0].id;
  delivery = (
    await db.query<{ id: string }>(
      "select public.request_web_invoice_delivery($1,$2,'invoice',$3) as id",
      [org, invoice, randomUUID()],
    )
  ).rows[0].id;
  await db.exec("set role service_role");
  await db.query("select public.admin_bootstrap('root@example.test')");
  await db.exec("reset role");
  await db.query(
    "insert into public.organization_members(organization_id,user_id,role) values($1,$2,'member')",
    [org, second],
  );
  await actor();
});
afterAll(async () => {
  await db?.close();
});
describe("database-enforced platform administration", () => {
  it("blocks anonymous execution and private table access", async () => {
    await db.exec("set role anon");
    await expect(db.query("select public.admin_overview()")).rejects.toThrow(
      "permission denied",
    );
    await actor();
    await expect(db.query("select * from private.admin_staff")).rejects.toThrow(
      "permission denied",
    );
    await expect(
      db.query("select private.admin_allowed('staff')"),
    ).rejects.toThrow("permission denied");
  });
  it("never confuses business owners with platform staff", async () => {
    await actor(outsider);
    expect(
      (await db.query<{ r: unknown }>("select public.admin_identity() as r"))
        .rows[0].r,
    ).toBeNull();
    await expect(listing("businesses")).rejects.toThrow("Verified platform");
    await expect(
      mutate("staff_access", second, {
        email: "outsider@example.test",
        role: "super_admin",
        active: true,
      }),
    ).rejects.toThrow("Verified platform");
    await actor();
  });
  it("requires verified MFA even when a role exists", async () => {
    await actor(root, "aal1");
    expect(
      (
        await db.query<{ r: { role: string } }>(
          "select public.admin_identity() as r",
        )
      ).rows[0].r.role,
    ).toBe("super_admin");
    await expect(listing("businesses")).rejects.toThrow("Verified platform");
    await expect(
      mutate("business_status", org, { active: false, expected: true }),
    ).rejects.toThrow("Verified platform");
    expect(
      (await db.query<{ r: boolean }>("select public.is_platform_admin() as r"))
        .rows[0].r,
    ).toBe(false);
    await actor();
  });
  it("returns bounded actual records with parameterized search", async () => {
    expect((await listing("businesses")).total).toBe(1);
    expect((await listing("businesses", "' OR 1=1 --")).total).toBe(0);
    expect((await listing("businesses", "Test", 2)).rows).toHaveLength(0);
    expect((await listing("businesses", "", -3)).page).toBe(1);
    for (const s of [
      "users",
      "support",
      "legacy_subscriptions",
      "subscriptions",
      "deliveries",
      "privacy",
      "staff",
      "audit",
      "invoices",
      "expenses",
      "payments",
      "contacts",
    ])
      expect((await listing(s)).rows).toBeInstanceOf(Array);
    await expect(listing("businesses; drop table auth.users")).rejects.toThrow(
      "Unknown administration",
    );
  });
  it("matches role permissions at the DB and UI layers", async () => {
    for (const role of roles) {
      await mutate("staff_access", second, {
        email: "second@example.test",
        role,
        active: true,
      });
      await actor(second);
      for (const permission of [
        "businesses",
        "users",
        "support",
        "subscriptions",
        "deliveries",
        "privacy",
        "staff",
        "audit",
        "finance",
      ]) {
        const section = permission === "finance" ? "invoices" : permission;
        if (can(role, permission))
          await expect(listing(section)).resolves.toHaveProperty("rows");
        else
          await expect(listing(section)).rejects.toThrow("Verified platform");
      }
      await actor();
    }
  });
  it("rejects unverified staff even with a valid role and AAL2", async () => {
    await mutate("staff_access", second, {
      email: "second@example.test",
      role: "support",
      active: true,
    });
    await db.exec("reset role");
    await db.query(
      "update auth.users set email_confirmed_at=null where id=$1",
      [second],
    );
    await actor(second);
    await expect(listing("businesses")).rejects.toThrow("Verified platform");
    await db.exec("reset role");
    await db.query(
      "update auth.users set email_confirmed_at=now() where id=$1",
      [second],
    );
    await actor();
  });
  it("prevents self-access changes and duplicate bootstrap", async () => {
    await expect(
      mutate("staff_access", root, {
        email: "root@example.test",
        role: "analyst",
        active: true,
      }),
    ).rejects.toThrow("different super admin");
    await db.exec("set role service_role");
    await expect(
      db.query("select public.admin_bootstrap('outsider@example.test')"),
    ).rejects.toThrow("already exists");
    await actor();
    await expect(
      db.query("select public.admin_bootstrap('outsider@example.test')"),
    ).rejects.toThrow("permission denied");
  });
  it("revokes permissions immediately including legacy endpoints", async () => {
    await mutate("staff_access", second, {
      email: "second@example.test",
      role: "support",
      active: false,
    });
    await actor(second);
    await expect(listing("support")).rejects.toThrow("Verified platform");
    await expect(db.query("select public.platform_overview()")).rejects.toThrow(
      "Permission denied",
    );
    await actor();
  });
  it("persists replies in the business-visible support conversation", async () => {
    await mutate("support_reply", ticket, {
      status: "pending",
      expected: "open",
      body: "Please upload the relevant details.",
    });
    await actor(outsider);
    const rows = await db.query<{ body: string }>(
      "select body from public.support_messages where ticket_id=$1",
      [ticket],
    );
    expect(
      rows.rows.some((x) => x.body === "Please upload the relevant details."),
    ).toBe(true);
    await actor();
    await expect(
      mutate("support_reply", ticket, {
        status: "closed",
        expected: "open",
        body: "stale response",
      }),
    ).rejects.toThrow("Ticket changed");
  });
  it("records reasons and refuses invalid or no-op actions", async () => {
    await expect(
      mutate(
        "business_status",
        org,
        { active: false, expected: true },
        "short",
      ),
    ).rejects.toThrow("reason");
    await expect(
      mutate("business_status", org, { active: true, expected: true }),
    ).rejects.toThrow("already applied");
    await expect(
      mutate("support_reply", ticket, {
        status: "invalid",
        expected: "pending",
        body: "",
      }),
    ).rejects.toThrow("Invalid support");
    const audit = await listing("audit");
    expect(audit.rows.some((x) => x.action === "support_reply")).toBe(true);
  });
  it("does not mark privacy work complete without evidence confirmation", async () => {
    await mutate("privacy_status", request, {
      status: "reviewing",
      expected: "requested",
      completed: false,
    });
    await expect(
      mutate("privacy_status", request, {
        status: "fulfilled",
        expected: "reviewing",
        completed: false,
      }),
    ).rejects.toThrow("Confirm actual");
    await expect(
      mutate(
        "privacy_status",
        request,
        { status: "fulfilled", expected: "reviewing", completed: true },
        "short evidence",
      ),
    ).rejects.toThrow("evidence");
    await mutate(
      "privacy_status",
      request,
      { status: "fulfilled", expected: "reviewing", completed: true },
      "Export delivered and verified: case reference TEST-1234",
    );
    await expect(
      mutate("privacy_status", request, {
        status: "reviewing",
        expected: "fulfilled",
        completed: false,
      }),
    ).rejects.toThrow("already resolved");
  });
  it("cancels only queued email and leaves uncertain/provider outcomes untouched", async () => {
    await mutate("delivery_cancel", delivery, {});
    await expect(mutate("delivery_cancel", delivery, {})).rejects.toThrow(
      "Only queued",
    );
    await db.exec("reset role");
    await db.query(
      "update public.web_email_deliveries set state='needs_review' where id=$1",
      [delivery],
    );
    await actor();
    await expect(mutate("delivery_cancel", delivery, {})).rejects.toThrow(
      "Only queued",
    );
  });
  it("suspends shared business access, stops reminders and protects against stale writes", async () => {
    await actor(outsider);
    await db.query("select public.set_web_reminder($1,$2,true)", [
      org,
      invoice,
    ]);
    await actor();
    await mutate("business_status", org, { active: false, expected: true });
    await actor(outsider);
    expect(
      (await db.query<{ r: boolean }>("select public.has_role($1) as r", [org]))
        .rows[0].r,
    ).toBe(false);
    await expect(
      db.query("select public.require_role($1,array['owner'])", [org]),
    ).rejects.toThrow("Permission denied");
    await actor();
    await expect(
      mutate("business_status", org, { active: false, expected: true }),
    ).rejects.toThrow("Business changed");
    expect((await listing("businesses", "", 1, "suspended")).total).toBe(1);
    await mutate("business_status", org, { active: true, expected: false });
    await db.exec("reset role");
    expect(
      (
        await db.query<{ enabled: boolean }>(
          "select enabled from public.web_reminder_schedules where organization_id=$1",
          [org],
        )
      ).rows[0].enabled,
    ).toBe(false);
    await actor();
  });
  it("controls shared memberships without transferring ownership or overwriting stale state", async () => {
    await mutate("member_access", second, {
      organization_id: org,
      role: "viewer",
      active: false,
      expected_role: "member",
      expected_active: true,
    });
    await actor(second);
    expect(
      (await db.query<{ r: boolean }>("select public.has_role($1) as r", [org]))
        .rows[0].r,
    ).toBe(false);
    await actor();
    await expect(
      mutate("member_access", second, {
        organization_id: org,
        role: "admin",
        active: true,
        expected_role: "member",
        expected_active: true,
      }),
    ).rejects.toThrow("Membership changed");
    await expect(
      mutate("member_access", outsider, {
        organization_id: org,
        role: "admin",
        active: true,
        expected_role: "owner",
        expected_active: true,
      }),
    ).rejects.toThrow("Owner transfer");
    const u = (
      await db.query<{ r: { memberships: unknown[] } }>(
        "select public.admin_user($1) as r",
        [second],
      )
    ).rows[0].r;
    expect(u.memberships).toHaveLength(1);
  });
  it("limits financial scope and audits financial inspection", async () => {
    expect((await listing("invoices", "", 1, "", randomUUID())).total).toBe(0);
    expect((await listing("invoices", "", 1, "", org)).total).toBe(1);
    expect((await listing("audit", "finance.viewed")).total).toBeGreaterThan(0);
  });
});

// Migration 020 (low-priority audit fixes), run after the suite above.
describe("low-priority audit fixes (migration 020)", () => {
  async function trusted(sql: string, params: unknown[] = []) {
    await db.exec("reset role");
    await db.query(sql, params);
    await actor();
  }
  it("rejects member replies to closed tickets in the database", async () => {
    await trusted(
      "update public.support_tickets set status='closed' where id=$1",
      [ticket],
    );
    await actor(outsider);
    const reply = () =>
      db.query(
        "insert into public.support_messages(organization_id,ticket_id,body) values($1,$2,'Still broken')",
        [org, ticket],
      );
    await expect(reply()).rejects.toThrow(/row-level security/);
    await trusted(
      "update public.support_tickets set status='open' where id=$1",
      [ticket],
    );
    await actor(outsider);
    await reply();
    await actor();
  });

  it("registers receipts with the stored object's size and type", async () => {
    const object = async (mimetype: string) => {
      const id = randomUUID();
      const path = `${org}/${id}/receipt.pdf`;
      await trusted(
        "insert into storage.objects(id,name,bucket_id,owner_id,metadata) values($1,$2,'receipts',$3,$4)",
        [
          randomUUID(),
          path,
          outsider,
          JSON.stringify({ size: 2048, mimetype }),
        ],
      );
      return { id, path };
    };
    const good = await object("application/pdf");
    await actor(outsider);
    // The client claims a different type and size; the stored object wins.
    await db.query(
      "select public.register_receipt($1,$2,$3,'receipt.pdf','image/png',1)",
      [org, good.id, good.path],
    );
    const saved = await db.query<{ mime: string; size_bytes: number }>(
      "select mime,size_bytes::int from public.receipts where id=$1",
      [good.id],
    );
    expect(saved.rows[0]).toEqual({
      mime: "application/pdf",
      size_bytes: 2048,
    });
    await actor();
    const bad = await object("text/html");
    await actor(outsider);
    await expect(
      db.query(
        "select public.register_receipt($1,$2,$3,'receipt.pdf','application/pdf',10)",
        [org, bad.id, bad.path],
      ),
    ).rejects.toThrow("JPEG, PNG or PDF");
    await actor();
  });

  it("counts pending invitations before any path reactivates a member", async () => {
    await trusted(
      `insert into public.web_billing_profiles(organization_id,stripe_customer_id,stripe_subscription_id,plan_id,status,current_period_end)
       values($1,'cus_admin_test','sub_admin_test','growth','active',now()+interval '1 month')
       on conflict(organization_id) do update set stripe_subscription_id='sub_admin_test',plan_id='growth',status='active',current_period_end=now()+interval '1 month'`,
      [org],
    );
    await db.exec("reset role");
    const used = (
      await db.query<{ n: number }>(
        `select (select count(*) from public.organization_members where organization_id=$1 and active)
          + (select count(distinct lower(email)) from public.organization_invitations
             where organization_id=$1 and accepted_at is null and expires_at>now()) as n`,
        [org],
      )
    ).rows[0].n;
    await actor();
    // Fill the remaining growth seats (5) with pending invitations.
    for (let n = 0; n < 5 - Number(used); n++)
      await trusted(
        "insert into public.organization_invitations(organization_id,email,role) values($1,$2,'member')",
        [org, `pending${n}@example.test`],
      );
    const reactivate = () =>
      mutate("member_access", second, {
        organization_id: org,
        role: "member",
        active: true,
        expected_role: "viewer",
        expected_active: false,
      });
    await expect(reactivate()).rejects.toThrow("no available seats");
    await trusted(
      "delete from public.organization_invitations where organization_id=$1 and email='pending0@example.test'",
      [org],
    );
    await reactivate();
    // A full plan still lets an invitee accept their own reserved seat.
    const invitee = randomUUID();
    await trusted(
      "insert into auth.users(id,email,email_confirmed_at) values($1,'pending1@example.test',now())",
      [invitee],
    );
    await db.exec("reset role");
    const token = (
      await db.query<{ token: string }>(
        "select token from public.organization_invitations where organization_id=$1 and email='pending1@example.test'",
        [org],
      )
    ).rows[0].token;
    await actor(invitee);
    await db.query("select public.accept_invitation($1)", [token]);
    await actor();
  });

  it("caps listing counts so large tables are never fully counted", async () => {
    await trusted(
      "insert into public.contacts(organization_id,type,name,email) select $1,'customer','Bulk '||g,'' from generate_series(1,10005) g",
      [org],
    );
    const result = (await listing("contacts")) as {
      total: number;
      more?: boolean;
      rows: unknown[];
    };
    expect(result.total).toBe(10000);
    expect(result.more).toBe(true);
    expect(result.rows).toHaveLength(25);
    const narrow = (await listing("contacts", "Test customer")) as {
      total: number;
      more?: boolean;
    };
    expect(narrow.more).toBe(false);
  });
});
