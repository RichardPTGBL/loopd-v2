import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("loopd_visitor_locale", "ar"));
});

test("a network failure shows a translated message", async ({ page }) => {
  await mockApi(page, "member", "ar");
  await page.route("**/api/events", (route) => route.abort());
  await page.goto("/events");
  await expect(page.getByText("تعذّر الوصول إلى الخادم")).toBeVisible();
});

test("the file picker shows translated text instead of the browser's", async ({ page }) => {
  await mockApi(page, "member", "ar");
  await page.goto("/profile");
  await expect(page.getByText("لم يتم اختيار ملف")).toBeVisible();
  await page.getByLabel("الصورة الشخصية", { exact: false }).setInputFiles({ name: "me.png", mimeType: "image/png", buffer: Buffer.from("x") });
  await expect(page.getByText("me.png")).toBeVisible();
});

test("the loading text follows the visitor language", async ({ page }) => {
  await mockApi(page, "member", "ar");
  await page.goto("/events/e1/home");
  await page.waitForLoadState("networkidle");
  await page.route("**/*_rsc=*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.getByRole("link", { name: "الصور" }).first().click();
  await expect(page.getByText("جارٍ تحميل الصور")).toBeVisible();
});

test("admin pages show formatted sizes and translated statuses", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("loopd_visitor_locale", "en"));
  await mockApi(page, "admin", "en");
  await page.goto("/admin/accounts");
  await expect(page.getByText("1.5 MB")).toBeVisible();
  await expect(page.getByText(/bytes/)).toHaveCount(0);
});

test("a saved message appears as a toast inside the viewport, even after scrolling a long form", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await mockApi(page, "member", "ar");
  await page.goto("/events/e1/settings");
  const save = page.getByRole("button").last();
  await save.scrollIntoViewIfNeeded();
  await save.click();
  const toast = page.locator("[data-sonner-toast]");
  await expect(toast).toBeVisible();
  await expect(toast).toBeInViewport();
});

test("an error from a save appears as a toast", async ({ page }) => {
  await mockApi(page, "member", "en");
  await page.addInitScript(() => localStorage.setItem("loopd_visitor_locale", "en"));
  await page.route("**/api/events/e1", (route) =>
    route.request().method() === "PUT" ? route.fulfill({ status: 400, json: { error: "invalid_request" } }) : route.fallback(),
  );
  await page.goto("/events/e1/settings");
  await page.getByRole("button", { name: "Save" }).first().click();
  await expect(page.locator("[data-sonner-toast][data-type='error']")).toBeVisible();
});
