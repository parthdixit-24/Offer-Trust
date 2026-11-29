import { test, expect } from "@playwright/test";
import path from "path";

test.describe("OfferTrust 3.0 — Full E2E Browser, Security & Responsive QA", () => {
  test("Public routes, Role Modal, Quick Verify, and zero console/overflow errors", async ({
    page,
    isMobile,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Trust Every Offer/i })
    ).toBeVisible();

    // Verify no horizontal overflow
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(overflow).toBe(false);

    // Screenshot homepage
    await page.screenshot({
      path: `qa-reports/screenshots/home-${isMobile ? "mobile" : "desktop"}.png`,
      fullPage: false,
    });

    // Quick Offer Verification with OT-2026-DEMO01
    await page
      .getByPlaceholder(/Enter OfferTrust Reference ID/i)
      .fill("OT-2026-DEMO01");
    await page.getByRole("button", { name: /Verify Authenticity/i }).click();
    await expect(page.getByText(/Aether FinTech Pvt Ltd/i).first()).toBeVisible();
    await expect(page.getByText(/PII & Salary Redacted/i)).toBeVisible();

    const firstFaq = page.locator("#faq details").first();
    await expect(firstFaq.locator("p")).toBeHidden();
    const question = firstFaq.locator("summary");
    await question.focus();
    await page.keyboard.press("Enter");
    await expect(firstFaq.locator("p")).toBeVisible();
    await page.keyboard.press("Space");
    await expect(firstFaq.locator("p")).toBeHidden();

    // Role Selection Modal (desktop)
    if (!isMobile) {
      await page.getByRole("button", { name: /^Login$/i }).click();
      await expect(
        page.getByRole("dialog")
      ).toBeVisible();
      await expect(page.getByRole("button", { name: "Close modal" })).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(page.getByRole("link", { name: /Platform Administrator/i })).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(page.getByRole("button", { name: "Close modal" })).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toBeHidden();
      await expect(page.getByRole("button", { name: /^Login$/i })).toBeFocused();
    }

    // Check public pages
    for (const route of [
      "/verify/OT-2026-DEMO01",
      "/registry",
      "/companies",
      "/security",
      "/help",
      "/legal/privacy",
      "/legal/terms",
    ]) {
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
    }

    await page.goto("/verify/OT-2026-DEMO01");
    await page.screenshot({
      path: `qa-reports/screenshots/passport-${isMobile ? "mobile" : "desktop"}.png`,
    });

    expect(consoleErrors).toEqual([]);
  });

  test("Unauthenticated protection & Google OAuth configuration notice", async ({
    page,
    request,
  }) => {
    // Protected APIs must reject unauthenticated requests with 401
    for (const api of [
      "/api/vault",
      "/api/compensation",
      "/api/audit",
      "/api/organizations",
      "/api/security",
    ]) {
      const res = await request.get(api);
      expect(res.status()).toBe(401);
    }

    // Upload CTA redirects unauthenticated user to candidate login
    await page.goto("/dashboard/candidate/upload");
    await expect(page).toHaveURL(/\/login\/candidate/);

    // Google Sign-In button shows configuration notice when unconfigured
    await page.getByRole("button", { name: /Continue with Google/i }).click();
    await expect(page).toHaveURL(/oauth_error=google_not_configured/);
    await expect(
      page.getByText(/Google Sign-In is not configured yet/i)
    ).toBeVisible();

    // Admin login has no public registration or Google button
    await page.goto("/login/admin");
    await expect(
      page.getByRole("button", { name: /Continue with Google/i })
    ).toHaveCount(0);
  });

  test("Candidate full workflow: login, upload offer, vault persistence, scam check, and logout", async ({
    page,
    isMobile,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/login/candidate");
    await page.locator("#login-email").fill("candidate@example.test");
    await page.locator("#login-password").fill("Demo@OfferTrust2026!");
    await page.getByRole("button", { name: /Sign In/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/candidate/);

    const crossOriginWrite = await page.request.patch("/api/notifications", {
      headers: { Origin: "https://attacker.example" },
      data: { markAll: true },
    });
    expect(crossOriginWrite.status()).toBe(403);

    // Check key candidate routes load cleanly
    for (const route of [
      "/dashboard/candidate/vault-files",
      "/dashboard/candidate/vault",
      "/dashboard/candidate/consent",
      "/dashboard/candidate/shared",
      "/dashboard/candidate/passport",
      "/dashboard/candidate/compare",
      "/dashboard/candidate/scam-check",
      "/dashboard/candidate/timeline",
      "/dashboard/candidate/companies",
      "/dashboard/candidate/fraud",
      "/dashboard/candidate/security",
    ]) {
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
    }

    // Cross-role access blocked (Candidate cannot access Admin)
    await page.goto("/dashboard/admin");
    await expect(page).not.toHaveURL(/\/dashboard\/admin/);

    // Upload authentic synthetic PDF through real UI
    await page.goto("/dashboard/candidate/upload");
    const offerInput = page.getByLabel("Choose offer letter");
    await offerInput.focus();
    await expect(offerInput).toBeFocused();
    await expect(page.getByLabel("Recruiter email")).toHaveCount(0);
    const samplePdf = path.join(
      process.cwd(),
      "public",
      "demo-offers",
      "01-authentic-offer.pdf"
    );
    await offerInput.setInputFiles(samplePdf);
    await expect(page.getByLabel("Recruiter email")).toBeVisible();
    await page.getByLabel("Job title").fill("Candidate supplied title");
    await page.getByRole("button", { name: /Submit & Analyze Offer/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/candidate\/offers\//);
    await expect(page.getByText("SIGNATURE VERIFIED", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Used in verification: Candidate supplied title")).toBeVisible();
    await expect(page.getByText("Read from letter: Software Development Engineer II")).toBeVisible();

    await page.goto("/dashboard/candidate/upload");
    await page.getByText("Try a sample offer", { exact: true }).click();
    const paymentSample = page.getByRole("button", { name: "Upfront payment request" });
    await paymentSample.click();
    await expect(page.getByRole("status")).toContainText("04-suspicious-payment-scam-offer.pdf");
    await expect(page.getByLabel("Recruiter email")).toBeVisible();
    await page.getByRole("button", { name: /Submit & Analyze Offer/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/candidate\/offers\//);
    await expect(page.getByRole("heading", { name: /risk findings/i })).toBeVisible();
    await expect(page.getByText("Do not pay any deposits or share sensitive personal IDs.")).toBeVisible();

    // Test Secure Vault upload & persistence across reload
    await page.goto("/dashboard/candidate/vault-files");
    await page.locator('input[type="file"]').setInputFiles(samplePdf);
    await expect(page.getByText(/01-authentic-offer\.pdf/i).first()).toBeVisible({
      timeout: 15000,
    });
    await page.reload();
    await expect(page.getByText(/01-authentic-offer\.pdf/i).first()).toBeVisible();

    await page.screenshot({
      path: `qa-reports/screenshots/candidate-vault-${isMobile ? "mobile" : "desktop"}.png`,
    });

    // Test Scam Check
    await page.goto("/dashboard/candidate/scam-check");
    await page
      .getByPlaceholder(/hr@careers-aetherfintech/i)
      .fill("hr@aetherfinteh.example.test");
    await page
      .getByRole("button", { name: /Analyze Recruitment Signal/i })
      .click();
    await expect(page.getByText("LOOKALIKE DOMAIN", { exact: true })).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test("HR, Company Admin, and Platform Admin dashboards render and enforce governance", async ({
    page,
    isMobile,
  }) => {
    // HR login
    await page.goto("/login/hr");
    await page.locator("#login-email").fill("hr@example.test");
    await page.locator("#login-password").fill("Demo@OfferTrust2026!");
    await page.getByRole("button", { name: /Sign In/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/hr/);
    await page.goto("/dashboard/hr/vault");
    await expect(page.getByRole("heading", { name: /HR Secure Vault/i })).toBeVisible();
    await expect(page.getByText(/5\.00 GB/)).toBeVisible();

    // Company Admin login
    await page.goto("/login/company");
    await page.locator("#login-email").fill("company@example.test");
    await page.locator("#login-password").fill("Demo@OfferTrust2026!");
    await page.getByRole("button", { name: /Sign In/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/company/);
    await expect(page.getByText(/Aether FinTech Pvt Ltd/i)).toBeVisible();
    await page.goto("/dashboard/company/vault");
    await expect(page.getByText(/5\.00 GB/)).toBeVisible();

    // Platform Admin login
    await page.goto("/login/admin");
    await page.locator("#login-email").fill("admin@example.test");
    await page.locator("#login-password").fill("Admin@OfferTrust2026!");
    await page.getByRole("button", { name: /Sign In/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/admin/);
    await expect(page.getByText(/INTACT/i).first()).toBeVisible();
    await expect(page.getByText("Requires an independent administrator.")).toBeVisible();

    await page.screenshot({
      path: `qa-reports/screenshots/admin-${isMobile ? "mobile" : "desktop"}.png`,
    });
  });
});
