import { expect, test, type Page } from "@playwright/test";
import { DEFAULT_EVENT_COLOUR } from "../lib/guest";

const settings = (level: string, removeBranding = false) => ({
  event_id: "e1", event_uuid: "u1", event_name: "W", event_date: "2027-09-14", event_level: level, event_status: "active",
  role: "owner", locale: "en", theme_colour: DEFAULT_EVENT_COLOUR, theme_shade: false, remove_branding: removeBranding,
});

async function openAppearance(page: Page, level: string, puts: string[]) {
  await page.addInitScript(() => localStorage.setItem("loopd_visitor_locale", "en"));
  await page.route("**/api/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/api/account") return route.fulfill({ json: { id: "a", kind: "owner", role: "owner", locale: "en" } });
    if (path === "/api/events/e1" && request.method() === "PUT") {
      puts.push(request.postData() ?? "");
      return route.fulfill({ json: {} });
    }
    if (path === "/api/events/e1") return route.fulfill({ json: settings(level) });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("/events/e1/settings?tab=appearance");
}

for (const level of ["free", "plus"]) {
  test(`remove branding is locked on ${level} and links to the upgrade page`, async ({ page }) => {
    await openAppearance(page, level, []);
    const box = page.getByRole("checkbox", { name: "Remove Loopd branding" });
    await expect(box).toBeDisabled();
    await expect(page.getByRole("link", { name: /Requires Pro/ }).first()).toHaveAttribute("href", "/events/e1/upgrade");
  });
}

test("remove branding on Pro can be ticked and is saved", async ({ page }) => {
  const puts: string[] = [];
  await openAppearance(page, "pro", puts);
  const box = page.getByRole("checkbox", { name: "Remove Loopd branding" });
  await expect(box).toBeEnabled();
  await box.check();
  await page.getByRole("button", { name: "Save" }).first().click();
  await expect.poll(() => puts.length).toBe(1);
  expect(JSON.parse(puts[0]).remove_branding).toBe(true);
});

test("the guest welcome page hides Made with Loopd when branding is removed", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("loopd_visitor_locale", "en"));
  for (const removed of [false, true]) {
    await page.route("**/api/events/guest/e1", (route) =>
      route.fulfill({ json: { event_id: "e1", locale: "en", theme_colour: DEFAULT_EVENT_COLOUR, welcome_title: "Hi", welcome_description: "", welcome_submit: "Go", album_rights: 1, remove_branding: removed } }),
    );
    await page.goto("/events/e1");
    await expect(page.getByRole("heading", { name: "Hi" })).toBeVisible();
    await expect(page.getByText("Made with Loopd")).toHaveCount(removed ? 0 : 1);
  }
});
