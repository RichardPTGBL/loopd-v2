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
