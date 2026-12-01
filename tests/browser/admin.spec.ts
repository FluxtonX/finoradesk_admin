import { test, expect, type Page } from "@playwright/test";
const fixture = "http://127.0.0.1:54339";
async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill("operator@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("isolated-test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
test.beforeEach(async ({ request }) => {
  await request.post(`${fixture}/__test/reset`);
});
test("requires sign-in and MFA, then shows the actual dashboard", async ({
  page,
  request,
}, info) => {
  await page.goto("/console");
  await expect(page).toHaveURL(/\/login/);
  await request.post(`${fixture}/__test/state`, { data: { aal: "aal1" } });
  await login(page);
  await expect(
    page.getByRole("heading", { name: "Verify your identity." }),
  ).toBeVisible();
  await page.getByLabel("Authenticator code").fill("123456");
  await page.getByRole("button", { name: "Verify and continue" }).click();
  await expect(
    page.getByRole("heading", { name: "The platform, in perspective." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.screen.width + 1,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/${info.project.name}-overview.png`,
    fullPage: true,
    caret: "initial",
  });
});
test("searches businesses, paginates and applies an audited confirmed suspension", async ({
  page,
  request,
}, info) => {
  await login(page);
  await page.goto("/console/businesses");
  await expect(page.getByText("1–25 of 28")).toBeVisible();
  await page
    .getByRole("link", { name: "Next", exact: true })
    .scrollIntoViewIfNeeded();
  await page.getByRole("link", { name: "Next", exact: true }).click();
  await expect(page.getByText("26–28 of 28")).toBeVisible();
  await page.getByLabel("Search businesses").fill("Acacia");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page
    .getByRole("link", { name: "Acacia Creative Studio", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Acacia Creative Studio" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Suspend business" }),
  ).toBeDisabled();
  await page
    .getByLabel("Reason for this action")
    .fill("Owner requested temporary suspension for review.");
  await page
    .getByLabel("I have reviewed this change and want to apply it.")
    .check();
  await page.getByRole("button", { name: "Suspend business" }).click();
  await expect(
    page.getByRole("button", { name: "Reactivate business" }),
  ).toBeVisible();
  expect(
    (await (await request.get(`${fixture}/__test/state`)).json()).active,
  ).toBe(false);
  await page.screenshot({
    path: `test-results/${info.project.name}-business.png`,
    fullPage: true,
    caret: "initial",
  });
});
test("opens the support conversation and saves a visible reply", async ({
  page,
}) => {
  await login(page);
  await page.goto("/console/support");
  await page.getByRole("link", { name: "Help with an invoice" }).click();
  await expect(
    page.getByText("Please help me review an invoice."),
  ).toBeVisible();
  await page.getByLabel("Ticket status").selectOption("pending");
  await page
    .getByLabel("Reply to business")
    .fill("We are reviewing the invoice details with you.");
  await page
    .getByLabel("Reason for this action")
    .fill("Replying to the customer support request.");
  await page
    .getByLabel("I have reviewed this change and want to apply it.")
    .check();
  await page.getByRole("button", { name: "Save response" }).click();
  await expect(
    page.getByText("We are reviewing the invoice details with you.", {
      exact: true,
    }),
  ).toBeVisible();
});
test("restricts support staff and rejects direct financial routes", async ({
  page,
  request,
}) => {
  await request.post(`${fixture}/__test/state`, { data: { role: "support" } });
  await login(page);
  await page.goto("/console/businesses");
  await expect(
    page.getByRole("heading", { name: "Every business, together." }),
  ).toBeVisible();
  await page.goto("/console/finance/invoices");
  await expect(
    page.getByText("Your role does not have access to that section."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Financial records", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Staff & roles", exact: true }),
  ).toHaveCount(0);
  await request.post(`${fixture}/__test/state`, {
    data: { staffActive: false },
  });
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "A platform role is required." }),
  ).toBeVisible();
});
test("renders every administration section, source tabs and safe failure states", async ({
  page,
  request,
}, info) => {
  await login(page);
  for (const path of [
    "users",
    "finance/invoices",
    "finance/expenses",
    "finance/payments",
    "finance/contacts",
    "subscriptions",
    "legacy_subscriptions",
    "deliveries",
    "privacy",
    "staff",
    "audit",
    "system",
  ]) {
    await page.goto(`/console/${path}`);
    await expect(page.locator("main h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.screen.width + 1,
      ),
    ).toBe(true);
  }
  await page.goto("/console/deliveries");
  await page.getByRole("group").getByText("Details", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Cancel queued email" }),
  ).toBeDisabled();
  await page
    .getByLabel("Reason for this action")
    .fill("Customer requested cancellation before delivery.");
  await page
    .getByLabel("I have reviewed this change and want to apply it.")
    .check();
  await page.getByRole("button", { name: "Cancel queued email" }).click();
  await expect(
    page.getByRole("table").getByText("cancelled", { exact: true }),
  ).toBeVisible();
  await page.goto("/console/staff");
  await page.screenshot({
    path: `test-results/${info.project.name}-staff.png`,
    fullPage: true,
    caret: "initial",
  });
  await request.post(`${fixture}/__test/state`, { data: { failure: true } });
  await page.goto("/console/businesses");
  await expect(
    page.getByRole("heading", { name: "Records could not be loaded." }),
  ).toBeVisible();
  await request.post(`${fixture}/__test/state`, { data: { failure: false } });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", { name: "Every business, together." }),
  ).toBeVisible();
  await page.getByLabel("Search businesses").fill("No matching company");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No matching records." }),
  ).toBeVisible();
});

test("keeps mobile navigation accessible and protects privacy completion", async ({
  page,
}, info) => {
  await login(page);
  await expect(
    page.getByRole("heading", { name: "The platform, in perspective." }),
  ).toBeVisible();
  if (info.project.name === "mobile") {
    await page
      .getByRole("button", { name: "Open navigation", exact: true })
      .click();
    await expect(
      page.getByRole("navigation", { name: "Administration" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("button", { name: "Open navigation", exact: true }),
    ).toBeFocused();
    await page
      .getByRole("button", { name: "Open navigation", exact: true })
      .click();
    await page
      .getByRole("link", { name: "Privacy requests", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Open navigation", exact: true }),
    ).toBeVisible();
  } else await page.goto("/console/privacy");
  await page.getByRole("group").getByText("Details", { exact: true }).click();
  await page.getByLabel("Request status").selectOption("fulfilled");
  await expect(
    page.getByLabel(
      "The actual export or deletion has been completed and verified through the approved handling process.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Update request" }),
  ).toBeDisabled();
});

test("pages send a restrictive content security policy", async ({
  request,
}) => {
  const csp = (await request.get("/login")).headers()[
    "content-security-policy"
  ];
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain(`connect-src 'self' ${fixture}`);
});
