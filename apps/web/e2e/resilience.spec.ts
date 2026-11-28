import { expect, test, type Page, type Route } from "@playwright/test";

const user = {
  id: "owner-1",
  name: "Morgan Owner",
  email: "owner@example.test",
  role: "owner",
};

async function fulfillJson(
  route: Route,
  body: unknown,
  status = 200,
  headers?: Record<string, string>,
) {
  await route.fulfill({ status, contentType: "application/json", headers, body: JSON.stringify(body) });
}

async function mockApi(page: Page, customers: () => Promise<{ status: number; body: unknown }>) {
  await page.addInitScript(() => window.localStorage.setItem("nnact:walkthrough:banner-dismissed:learn", "1"));
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    if (pathname === "/api/customers" && request.method() === "GET") {
      const result = await customers();
      return fulfillJson(route, result.body, result.status, result.status === 429 ? { "retry-after": "0" } : undefined);
    }
    if (pathname === "/api/auth/login" && request.method() === "POST") {
      return fulfillJson(route, { token: "header.payload.signature", user, orgId: "org-1" }, 200, {
        "set-cookie": "NNPsession=header.payload.signature; Path=/; HttpOnly; SameSite=Lax",
      });
    }
    if (pathname === "/api/auth/me") return fulfillJson(route, user);
    if (pathname === "/api/notifications/unread-count") return fulfillJson(route, { count: 0 });
    if (pathname === "/api/notifications") return fulfillJson(route, []);
    if (pathname === "/api/users") return fulfillJson(route, []);
    return fulfillJson(route, []);
  });
}

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email or phone", { exact: true }).fill("owner@example.test");
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-battery-staple");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
}

test("retries a rate-limited read and renders the recovered data", async ({ page }) => {
  let attempts = 0;
  await mockApi(page, async () => {
    attempts += 1;
    if (attempts === 1) {
      return { status: 429, body: { error: "Too many requests", code: "RATE_LIMITED", retryable: true } };
    }
    return {
      status: 200,
      body: [
        {
          id: "customer-1",
          name: "Taylor Morgan",
          email: "taylor@example.test",
          phone: "515-555-0101",
          createdAt: "2026-07-11T12:00:00.000Z",
        },
      ],
    };
  });

  await signIn(page);
  await page.goto("/customers");
  await expect(page.getByText("Taylor Morgan")).toBeVisible();
  expect(attempts).toBeGreaterThanOrEqual(2);
});

test("shows a clear error after retryable failures are exhausted", async ({ page }) => {
  let attempts = 0;
  await mockApi(page, async () => {
    attempts += 1;
    return { status: 503, body: { error: "Temporarily unavailable", code: "UNAVAILABLE", retryable: true } };
  });

  await signIn(page);
  await page.goto("/customers");
  await expect(page.getByText("Customers could not be loaded.")).toBeVisible();
  expect(attempts).toBeGreaterThanOrEqual(3);
});

test("does not retry a client error", async ({ page }) => {
  let attempts = 0;
  await mockApi(page, async () => {
    attempts += 1;
    return { status: 400, body: { error: "Bad request", code: "BAD_REQUEST", retryable: false } };
  });

  await signIn(page);
  await page.goto("/customers");
  await expect(page.getByText("Customers could not be loaded.")).toBeVisible();
  expect(attempts).toBeLessThan(3);
});
