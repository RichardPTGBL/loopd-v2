import { expect, test } from "@playwright/test";
import { DEFAULT_EVENT_COLOUR } from "../lib/guest";

const event = {
  event_id: "e1", event_name: "W", event_level: "pro", locale: "en", theme_colour: DEFAULT_EVENT_COLOUR,
  welcome_title: "Hi", welcome_description: "", welcome_submit: "Go", album_rights: 1,
  remove_branding: false, guest_require_consent: false,
  custom_datafields: [
    { id: "f1", position: 1, title: "Diet", type: "list", required: true, allow_other: true, list_options: ["Veg", "Vegan"] },
  ],
};

test("choosing Other on a list field keeps the choice while typing and submits the typed text", async ({ page }) => {
  let body = "";
  await page.addInitScript(() => localStorage.setItem("loopd_visitor_locale", "en"));
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/events/guest/e1") return route.fulfill({ json: event });
    if (path === "/api/guest/signin") {
      body = route.request().postData() ?? "";
      return route.fulfill({ json: { id: "g1", event_id: "e1", name: "Sam", email: "s@e.com" } });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("/events/e1/signin");
  const diet = page.getByLabel("Diet", { exact: true });
  await expect(page.getByLabel("Diet: other")).toHaveCount(0);

  await diet.selectOption("Veg");
  await diet.selectOption({ label: "Other" });
  await page.getByLabel("Diet: other").fill("Pescatarian");
  await expect(diet).toHaveValue("__other__");
  await expect(page.getByLabel("Diet: other")).toHaveValue("Pescatarian");

  await page.getByLabel("Name").fill("Sam");
  await page.getByLabel("Email").fill("s@e.com");
  await page.locator("form button[type=submit]").click();
  await expect.poll(() => body).toContain("Pescatarian");
  expect(JSON.parse(body).custom_data).toEqual({ f1: "Pescatarian" });
});
