// Company sign-up: four steps, one question each, Firebase-style. The API is
// mocked; the tests check navigation, validation, Back keeping data, the
// password never being stored, and the final create call.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Page, type Route } from "@playwright/test";

const shots = process.env.SIGNUP_SHOTS_DIR;

async function snap(page: Page, name: string) {
  if (!shots) return;
  await page.waitForTimeout(700); // let the art panel's entrance animation settle
  await mkdir(shots, { recursive: true });
  await page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true });
}

async function json(route: Route, body: unknown, status = 200) {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

interface Calls {
  start: Array<Record<string, unknown>>;
  complete: Array<Record<string, unknown>>;
  branch: Array<Record<string, unknown>>;
}

async function mockApi(page: Page, network: { offline: boolean } = { offline: false }): Promise<Calls> {
  const calls: Calls = { start: [], complete: [], branch: [] };
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const body = request.postDataJSON() as Record<string, unknown> | null;
    if (url.pathname.endsWith("/auth/me")) return json(route, { error: "unauthorized" }, 401);
    if (url.pathname.endsWith("/onboarding/registrations") && request.method() === "POST") {
      if (network.offline) return route.abort("internetdisconnected");
      calls.start.push(body ?? {});
      return json(route, { registrationId: "r1", status: "pending_verification", channel: "phone", maskedTarget: "+237 ••• •• 123", delivery: "sent" }, 201);
    }
    if (url.pathname.endsWith("/onboarding/registrations/complete")) {
      calls.complete.push(body ?? {});
      if (body?.code !== "123456") return json(route, { error: "That code is not right.", code: "CODE_INVALID" }, 400);
      return json(route, {
        token: "t",
        accessToken: "t",
        user: { id: "u1", name: "Awa Ngono", email: "p@phone-only.invalid", role: "owner", orgId: "o1" },
        org: { id: "o1", publicId: "123456789012", name: "Froid Express" },
        branch: { publicId: "main-branch", name: "Main Branch" },
        onboarding: { status: "in_progress", steps: [], completedCount: 1, totalCount: 12 },
      }, 201);
    }
    if (url.pathname.includes("/branches/")) {
      calls.branch.push(body ?? {});
      return json(route, { ok: true });
    }
    return json(route, { error: "not mocked" }, 404);
  });
  return calls;
}

test.describe("company sign-up", () => {
  // The API is mocked; CSP would otherwise block the mocked API origin when it differs from the dev build.
  test.use({ storageState: { cookies: [], origins: [] }, locale: "en-US", bypassCSP: true });

  test("walks through four steps and creates the company", async ({ page }) => {
    const calls = await mockApi(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/signup");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("First, who is creating this company?");
    await expect(page.getByText("Step 1 of 4")).toBeVisible();
    await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
    await expect(page.getByLabel("Your full name")).toBeFocused();
    await snap(page, "desktop-1-account");

    // Continue stays disabled until the step is valid; leaving a field explains what is missing, quietly.
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
    await page.getByLabel("Your full name").press("Tab");
    await expect(page.getByText("Enter your full name.")).toBeVisible();
    await expect(page.getByLabel("Your full name")).toHaveAttribute("aria-describedby", "signup-name-error");
    await snap(page, "desktop-1-account-errors");

    await page.getByLabel("Your full name").fill("Awa Ngono");
    await page.getByLabel("Mobile phone number").fill("6 99 00 01 23");
    await page.getByLabel("Choose a password").fill("Froid-express-2026");
    await page.getByLabel("Choose a password").press("Enter");

    await expect(page).toHaveURL(/step=company/);
    await expect(page.getByText("Step 2 of 4")).toBeVisible();
    const company = page.getByRole("textbox", { name: "What is your company called?" });
    await expect(company).toBeFocused();
    await company.fill("Froid Express Douala");
    await expect(page.getByText("froid-express-douala")).toBeVisible();
    await snap(page, "desktop-2-company");

    await page.goBack();
    await expect(page).toHaveURL(/step=account/);
    await expect(page.getByLabel("Your full name")).toHaveValue("Awa Ngono");
    await page.goForward();
    await expect(page.getByRole("textbox", { name: "What is your company called?" })).toHaveValue("Froid Express Douala");

    const stored = await page.evaluate(() => window.sessionStorage.getItem("nnact.signup-draft") ?? "");
    expect(stored).toContain("Froid Express Douala");
    expect(stored).not.toContain("Froid-express-2026");

    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByLabel("Branch name")).toHaveValue("Main Branch");
    await page.getByLabel("Town (optional)").fill("Douala");
    await snap(page, "desktop-3-branch");
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/step=company/);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByLabel("Town (optional)")).toHaveValue("Douala");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Review and create your company");
    await expect(page.getByText("Froid Express Douala")).toBeVisible();
    await snap(page, "desktop-4-review");
    await page.getByRole("button", { name: "Create company" }).click();

    await expect(page.getByRole("heading", { level: 1 })).toContainText("Enter the 6-digit code");
    expect(calls.start).toHaveLength(1);
    expect(calls.start[0]).toMatchObject({ businessName: "Froid Express Douala", ownerName: "Awa Ngono", phone: "237699000123" });
    await page.getByRole("textbox").fill("000000");
    await page.getByRole("button", { name: "Verify and create" }).click();
    await expect(page.getByText("That code is not right.")).toBeVisible();
    await snap(page, "desktop-4-code-error");
    await page.getByRole("textbox").fill("123456");
    await page.getByRole("button", { name: /Verify and create|Try again/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your company is ready");
    expect(calls.branch[0]).toMatchObject({ city: "Douala" });
    await snap(page, "desktop-5-done");
  });

  test("a network failure on create shows an inline retry, and French works", async ({ page }) => {
    const network = { offline: true };
    await mockApi(page, network);
    await page.clock.install();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/signup");
    await page.getByRole("button", { name: "Français" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("D'abord, qui crée cette entreprise ?");
    await expect(page.getByText("Étape 1 sur 4")).toBeVisible();
    await snap(page, "phone-1-account-fr");
    await page.getByRole("button", { name: "English" }).click();
    await page.getByLabel("Your full name").fill("Awa Ngono");
    await page.getByLabel("Mobile phone number").fill("699000123");
    await page.getByLabel("Choose a password").fill("Froid-express-2026");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("textbox", { name: "What is your company called?" }).fill("Froid Express");
    await snap(page, "phone-2-company");
    await page.getByRole("button", { name: "Continue" }).click();
    await snap(page, "phone-3-branch");
    await page.getByRole("button", { name: "Continue" }).click();
    await snap(page, "phone-4-review");
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(390);
    await page.getByRole("button", { name: "Create company" }).click();
    await expect(page.getByText(/couldn't reach NNACT Pro/)).toBeVisible({ timeout: 20_000 });
    await snap(page, "phone-4-error");
    network.offline = false;
    // After repeated failures the client's circuit breaker waits before trying the server again.
    await page.clock.fastForward(31_000);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Enter the 6-digit code");
    await snap(page, "phone-4-code");
  });
});
