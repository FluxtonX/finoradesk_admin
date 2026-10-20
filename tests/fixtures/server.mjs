// Isolated test double. Never imported by the app and cannot contact a provider.
import { createServer } from "node:http";
import { createHmac } from "node:crypto";
const USER = "10000000-0000-4000-8000-000000000001",
  ORG = "20000000-0000-4000-8000-000000000001",
  TICKET = "30000000-0000-4000-8000-000000000001",
  DELIVERY = "40000000-0000-4000-8000-000000000001";
let role = "super_admin",
  aal = "aal2",
  failure = false,
  active = true,
  ticketStatus = "open",
  reply = "",
  mutations = 0,
  staffActive = true,
  deliveryStatus = "queued";
const now = () => new Date().toISOString();
const factor = {
  id: "50000000-0000-4000-8000-000000000001",
  factor_type: "totp",
  status: "verified",
  friendly_name: "Isolated authenticator",
  created_at: now(),
  updated_at: now(),
};
const user = () => ({
  id: USER,
  aud: "authenticated",
  role: "authenticated",
  email: "operator@example.test",
  email_confirmed_at: now(),
  created_at: now(),
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
  factors: [factor],
});
function token() {
  const head = Buffer.from(
      JSON.stringify({ alg: "HS256", typ: "JWT" }),
    ).toString("base64url"),
    body = Buffer.from(
      JSON.stringify({
        sub: USER,
        aal,
        role: "authenticated",
        aud: "authenticated",
        exp: Math.floor(Date.now() / 1000) + 3600,
        iat: Math.floor(Date.now() / 1000),
      }),
    ).toString("base64url");
  return `${head}.${body}.${createHmac("sha256", "isolated-test-fixture").update(`${head}.${body}`).digest("base64url")}`;
}
const session = () => ({
  access_token: token(),
  refresh_token: "isolated-refresh",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  token_type: "bearer",
  user: user(),
});
const grants = {
  operations: [
    "overview",
    "businesses",
    "users",
    "support",
    "deliveries",
    "privacy",
    "audit",
    "system",
    "business_write",
    "support_write",
    "delivery_write",
    "privacy_write",
  ],
  support: ["overview", "businesses", "support", "support_write"],
  billing: ["overview", "businesses", "subscriptions"],
  analyst: ["overview"],
};
const can = (p) =>
  staffActive &&
  aal === "aal2" &&
  (role === "super_admin" || grants[role]?.includes(p));
const business = () => ({
  id: ORG,
  name: "Acacia Creative Studio",
  active,
  address: "20 Test Street",
  timezone: "Australia/Sydney",
  currency: "AUD",
  gst_registered: true,
  reporting_basis: "accrual",
  created_at: now(),
});
function records(section) {
  const common = {
    organization_id: ORG,
    business: "Acacia Creative Studio",
    created_at: now(),
  };
  if (section === "businesses")
    return Array.from({ length: 28 }, (_, i) => ({
      ...common,
      ...business(),
      id:
        i === 0
          ? ORG
          : `20000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
      name: i === 0 ? "Acacia Creative Studio" : `Test studio ${i + 1}`,
      status: active ? "active" : "suspended",
      members: 3,
      plan: "growth",
      subscription_status: "active",
    }));
  if (section === "users")
    return [
      {
        id: USER,
        email: "operator@example.test",
        name: "Test operator",
        status: "verified",
        businesses: 1,
        created_at: now(),
        last_sign_in_at: now(),
      },
    ];
  if (section === "support")
    return [
      {
        ...common,
        id: TICKET,
        subject: "Help with an invoice",
        status: ticketStatus,
        created_by: USER,
      },
    ];
  if (section === "subscriptions")
    return [
      {
        ...common,
        id: ORG,
        plan_id: "growth",
        status: "active",
        stripe_subscription_id: "sub_isolated",
        stripe_customer_id: "cus_isolated",
        current_period_end: now(),
        cancel_at_period_end: false,
      },
    ];
  if (section === "legacy_subscriptions")
    return [
      {
        ...common,
        id: ORG,
        plan_id: "starter",
        status: "trialing",
        provider: "test",
        valid_until: now(),
      },
    ];
  if (section === "deliveries")
    return [
      {
        ...common,
        id: DELIVERY,
        invoice_id: TICKET,
        kind: "invoice",
        recipient: "recipient@example.test",
        status: deliveryStatus,
        attempts: 0,
        message_id: null,
        last_error: null,
      },
    ];
  if (section === "privacy")
    return [
      {
        ...common,
        id: DELIVERY,
        kind: "export",
        status: "requested",
        user_id: USER,
      },
    ];
  if (section === "staff")
    return [
      {
        id: USER,
        email: "operator@example.test",
        role,
        active: true,
        status: "active",
        created_at: now(),
      },
    ];
  if (section === "audit")
    return [
      {
        ...common,
        id: "1",
        action: "business.viewed",
        actor: "operator@example.test",
        reason: "Business detail opened",
        target_id: ORG,
        details: { before: { active: true }, after: { active: false } },
      },
    ];
  if (section === "invoices")
    return [
      {
        ...common,
        id: TICKET,
        number: "INV-000001",
        customer: "Test customer",
        status: "issued",
        total_cents: 11000,
        tax_cents: 1000,
        issue_date: now(),
        due_date: now(),
      },
    ];
  if (section === "expenses")
    return [
      {
        ...common,
        id: TICKET,
        description: "Software subscription",
        status: "paid",
        total_cents: 2200,
        tax_cents: 200,
        transaction_date: now(),
      },
    ];
  if (section === "payments")
    return [
      {
        ...common,
        id: TICKET,
        amount_cents: 11000,
        payment_date: now(),
        reference: "TEST payment",
        status: "manual",
      },
    ];
  if (section === "contacts")
    return [
      {
        ...common,
        id: TICKET,
        name: "Test customer",
        status: "customer",
        email: "customer@example.test",
        phone: "",
        archived: false,
      },
    ];
  return [];
}
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1:54339");
  let body = "";
  for await (const c of req) body += c;
  let input = {};
  try {
    input = JSON.parse(body || "{}");
  } catch {}
  function send(data, status = 200) {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "*",
      "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    });
    res.end(JSON.stringify(data));
  }
  if (req.method === "OPTIONS") return send({});
  if (url.pathname === "/health") return send({ ok: true });
  if (url.pathname === "/__test/reset") {
    role = "super_admin";
    aal = "aal2";
    failure = false;
    active = true;
    reply = "";
    ticketStatus = "open";
    mutations = 0;
    staffActive = true;
    deliveryStatus = "queued";
    return send({ ok: true });
  }
  if (url.pathname === "/__test/state") {
    if (req.method === "POST") {
      role = input.role ?? role;
      aal = input.aal ?? aal;
      failure = input.failure ?? failure;
      staffActive = input.staffActive ?? staffActive;
    }
    return send({
      role,
      aal,
      active,
      ticketStatus,
      reply,
      mutations,
      deliveryStatus,
    });
  }
  if (url.pathname === "/auth/v1/token") {
    if (input.email && input.email !== "operator@example.test")
      return send({ msg: "Invalid credentials" }, 400);
    return send(session());
  }
  if (url.pathname === "/auth/v1/user")
    return req.headers.authorization?.startsWith("Bearer ey")
      ? send(user())
      : send({ message: "Unauthorized" }, 401);
  if (url.pathname === "/auth/v1/logout") return send({});
  if (url.pathname === "/auth/v1/factors")
    return send({ all: [factor], totp: [factor], phone: [] });
  if (url.pathname.endsWith("/challenge"))
    return send({
      id: "challenge-test",
      expires_at: Math.floor(Date.now() / 1000) + 300,
    });
  if (url.pathname.endsWith("/verify")) {
    if (input.code !== "123456") return send({ message: "Invalid code" }, 400);
    aal = "aal2";
    return send(session());
  }
  if (url.pathname.startsWith("/rest/v1/rpc/")) {
    const name = url.pathname.split("/").pop();
    if (name === "admin_identity")
      return send(staffActive ? { role, active: true, user_id: USER } : null);
    if (failure)
      return send({ code: "PGRST202", message: "Fixture unavailable" }, 503);
    const permission =
      name === "admin_overview"
        ? "overview"
        : name === "admin_business"
          ? "businesses"
          : name === "admin_user"
            ? "users"
            : name === "admin_ticket"
              ? "support"
              : name === "admin_mutate"
                ? {
                    business_status: "business_write",
                    support_reply: "support_write",
                    delivery_cancel: "delivery_write",
                    privacy_status: "privacy_write",
                    staff_access: "staff",
                    member_access: "staff",
                  }[input.operation]
                : ["invoices", "expenses", "payments", "contacts"].includes(
                      input.section,
                    )
                  ? "finance"
                  : input.section === "legacy_subscriptions"
                    ? "subscriptions"
                    : input.section;
    if (!can(permission))
      return send(
        { code: "42501", message: "Verified platform permission required" },
        403,
      );
    if (name === "admin_overview")
      return send({
        businesses: 28,
        active_businesses: 27,
        users: 46,
        signups_30d: 12,
        active_invoicing_30d: 18,
        open_tickets: 1,
        active_subscriptions: 19,
        cancelled_subscriptions: 2,
        email_needs_review: 1,
        email_failed: 0,
        privacy_pending: 1,
        generated_at: now(),
      });
    if (name === "admin_list") {
      let rows = records(input.section);
      if (input.search_text)
        rows = rows.filter((r) =>
          Object.values(r)
            .join(" ")
            .toLowerCase()
            .includes(input.search_text.toLowerCase()),
        );
      if (input.state_filter)
        rows = rows.filter((r) => r.status === input.state_filter);
      if (input.business_id)
        rows = rows.filter(
          (r) =>
            r.organization_id === input.business_id ||
            r.id === input.business_id,
        );
      const page = input.page_number || 1;
      return send({
        rows: rows.slice((page - 1) * 25, page * 25),
        total: rows.length,
        page,
        size: 25,
      });
    }
    if (name === "admin_business")
      return send({
        business: business(),
        members: [
          {
            id: USER,
            email: "owner@example.test",
            role: "owner",
            active: true,
          },
        ],
        invoices: 12,
        expenses: 6,
        contacts: 4,
        receipts: 3,
        subscription: can("subscriptions") ? records("subscriptions")[0] : null,
      });
    if (name === "admin_user")
      return send({
        ...user(),
        name: "Test operator",
        verified: true,
        memberships: [
          {
            organization_id: ORG,
            business: "Acacia Creative Studio",
            business_active: true,
            role: "owner",
            active: true,
          },
        ],
      });
    if (name === "admin_ticket")
      return send({
        ticket: records("support")[0],
        business: "Acacia Creative Studio",
        messages: [
          {
            id: "first",
            body: "Please help me review an invoice.",
            created_at: now(),
            staff: false,
          },
          ...(reply
            ? [{ id: "reply", body: reply, created_at: now(), staff: true }]
            : []),
        ],
      });
    if (name === "admin_mutate") {
      mutations++;
      if (input.operation === "business_status") active = input.payload.active;
      if (input.operation === "support_reply") {
        ticketStatus = input.payload.status;
        reply = input.payload.body;
      }
      if (input.operation === "delivery_cancel") deliveryStatus = "cancelled";
      return send(null);
    }
  }
  return send({ message: "Fixture endpoint unavailable" }, 404);
});
server.listen(54339, "127.0.0.1");
