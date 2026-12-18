import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";

test("the event page shows placeholders, not a zero count or the fallback title, while loading", async ({ page }) => {
  await mockApi(page, "member", "en");
  await page.addInitScript(() => localStorage.setItem("loopd_visitor_locale", "en"));
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/events/e1", async (route) => {
    await gate;
    await route.fallback();
  });
  await page.goto("/events/e1/home");
  await expect(page.locator("[data-slot=skeleton]").first()).toBeVisible();
  await expect(page.getByText(/photos & videos/)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);

  release();
  await expect(page.getByRole("heading", { level: 1, name: "Maya and Dev's wedding" })).toBeVisible();
  await expect(page.getByText(/photos & videos|media/i).first()).toBeVisible();
  await expect(page.locator("[data-slot=skeleton]")).toHaveCount(0);
});

for (const suspended of [false, true]) {
  test(`agency account page offers ${suspended ? "Restore" : "Suspend"} only, when ${suspended ? "" : "not "}suspended`, async ({ page }) => {
    await mockApi(page, "agency", "en");
    await page.addInitScript(() => localStorage.setItem("loopd_visitor_locale", "en"));
    await page.route("**/api/agency/accounts/s1", (route) =>
      route.fulfill({
        json: { account: { id: "s1", account_name: "Client One", kind: "owner", suspended, suspension_reason: null, parent_account_id: "p1" }, events: [] },
      }),
    );
    await page.goto("/agency/accounts/s1");
    await expect(page.getByRole("heading", { name: "Client One" })).toBeVisible();
    await expect(page.getByRole("button", { name: suspended ? "Restore" : "Suspend" })).toBeVisible();
    await expect(page.getByRole("button", { name: suspended ? "Suspend" : "Restore" })).toHaveCount(0);
  });
}
