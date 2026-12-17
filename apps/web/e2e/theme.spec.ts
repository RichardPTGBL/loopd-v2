import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

test("theme switch toggles, persists across reload and responds to the keyboard", async ({ page }) => {
  await mockApi(page, "member", "en");
  await page.goto("/profile");
  const dark = () => page.evaluate(() => document.documentElement.classList.contains("dark"));
  const toggle = page.getByRole("switch", { name: "Dark theme" });

  await expect(toggle).toHaveAttribute("aria-checked", "false");
  expect(await dark()).toBe(false);

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  expect(await dark()).toBe(true);

  await page.reload();
  await expect(page.getByRole("switch", { name: "Dark theme" })).toHaveAttribute("aria-checked", "true");
  expect(await dark()).toBe(true);

  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  expect(await dark()).toBe(false);
});

test("with no stored choice the theme follows the operating system", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await mockApi(page, "member", "en");
  await page.goto("/profile");
  await expect(page.getByRole("switch", { name: "Dark theme" })).toHaveAttribute("aria-checked", "true");
  expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(true);
});

test("the theme saved on the account wins and a change is saved back", async ({ page }) => {
  await mockApi(page, "member", "en");
  await page.route("**/api/account", (route) =>
    route.fulfill({ json: { kind: "owner", role: "owner", suspended: false, locale: "en", given_name: "Maya", family_name: "Dee", account_name: "Maya D", avatar_path: null, theme: "dark" } }),
  );
  await page.goto("/profile");
  const toggle = page.getByRole("switch", { name: "Dark theme" });
  await expect(toggle).toHaveAttribute("aria-checked", "true");

  const saved = page.waitForRequest((request) => request.url().endsWith("/api/users/theme") && request.method() === "PUT");
  await toggle.click();
  expect((await saved).postDataJSON()).toEqual({ theme: "light" });
});
