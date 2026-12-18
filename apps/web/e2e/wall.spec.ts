import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { DEFAULT_EVENT_COLOUR } from "../lib/guest";

const fixture = (name: string) => readFileSync(join(__dirname, "fixtures", name));
const event = {
  event_id: "e1", event_uuid: "u1", event_name: "Wall", event_status: "active", event_level: "pro", locale: "en",
  theme_colour: DEFAULT_EVENT_COLOUR, welcome_title: "t", welcome_description: "d", welcome_submit: "s", guest_consent_message: "",
  photos_allowed: true, videos_allowed: true, text_posts_allowed: true, public_upload: true, album_rights: 1,
  image_seconds: 3, video_seconds: 3, side_images: true, video_sound: false, captions: false, wall_opacity: 80, wall_blur: 60,
};
const playlist = [
  { id: "p1", content_type: "photo", filename: "one.jpg", guest_name: "A", thumbnail_path: "/media/thumb.jpg", content_path: "/media/photo.jpg" },
  { id: "v1", content_type: "video", filename: "clip.webm", guest_name: "B", thumbnail_path: null, content_path: "/media/clip.webm" },
  { id: "p2", content_type: "photo", filename: "two.jpg", guest_name: "C", thumbnail_path: "/media/thumb.jpg", content_path: "/media/photo.jpg" },
];

/** Serves the wall from fixtures and counts requests per media file. */
async function openWall(page: Page, items = playlist, missing: string[] = []) {
  const hits: Record<string, number> = {};
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith("/api/media/")) {
      const name = path.split("/").pop() ?? "";
      hits[name] = (hits[name] ?? 0) + 1;
      if (missing.includes(name)) return route.fulfill({ status: 404, body: "" });
      const type = name.endsWith("webm") ? "video/webm" : "image/jpeg";
      return route.fulfill({ body: fixture(name), contentType: type });
    }
    return route.fulfill({ json: path === "/api/events/guest/e1" ? event : path === "/api/file/guest-list/e1" ? { items } : {} });
  });
  await page.goto("/wall/e1");
  return hits;
}

test("a video without a thumbnail is not requested as an image while it waits its turn", async ({ page }) => {
  const hits = await openWall(page);
  await expect(page.getByRole("img", { name: "one.jpg" })).toBeVisible();
  await page.waitForTimeout(1500);
  expect(hits["clip.webm"] ?? 0).toBe(0);
});

test("a thumbnail and photo that both fail are not retried in a loop", async ({ page }) => {
  const hits = await openWall(page, playlist, ["thumb.jpg", "photo.jpg"]);
  await page.waitForTimeout(2000);
  expect((hits["thumb.jpg"] ?? 0) + (hits["photo.jpg"] ?? 0)).toBeLessThan(12);
});

test("the video plays, then the wall moves on", async ({ page }) => {
  await openWall(page);
  const video = page.locator("video");
  await expect(video).toBeVisible({ timeout: 8000 });
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused && v.readyState >= 2 && v.videoWidth > 0 && v.currentTime > 0)).toBe(true);
  await expect(page.getByRole("img", { name: "two.jpg" })).toBeVisible({ timeout: 8000 });
});

test("the blurred backdrop uses the thumbnail", async ({ page }) => {
  await openWall(page);
  await expect(page.getByRole("img", { name: "one.jpg" })).toBeVisible();
  const backdrop = page.locator("main > div[aria-hidden]").first();
  await expect.poll(() => backdrop.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain("/media/thumb.jpg");
  expect(await backdrop.evaluate((e) => getComputedStyle(e).filter)).toContain("blur");
});
