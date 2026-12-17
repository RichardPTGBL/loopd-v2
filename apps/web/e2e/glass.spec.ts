import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";
import { screens, variants, viewports } from "./screens";

const axeSource = require.resolve("axe-core/axe.min.js");

for (const screen of screens) {
  for (const viewport of viewports) {
    for (const { locale, theme } of variants) {
      const suffix = theme === "dark" ? `${locale}-dark` : locale;
      test(`${screen.name} ${viewport.name} ${suffix}`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.addInitScript(
          ([language, mode]) => {
            localStorage.setItem("loopd_visitor_locale", language);
            localStorage.setItem("loopd_theme", mode);
          },
          [locale, theme],
        );
        await mockApi(page, screen.kind, locale);
        await page.goto(screen.path);
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => document.fonts.ready);

        await page.addScriptTag({ path: axeSource });
        const violations = await page.evaluate(async () => (await window.axe.run(document.body)).violations);
        expect(violations.map((v: { id: string; nodes: unknown[] }) => `${v.id} x${v.nodes.length}`)).toEqual([]);

        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        if (process.env.VISUAL === "off") return;
        await expect(page).toHaveScreenshot(`${screen.name}-${viewport.name}-${suffix}.png`, { fullPage: true });
      });
    }
  }
}

declare global {
  interface Window {
    axe: { run: (context: Element) => Promise<{ violations: Array<{ id: string; nodes: unknown[] }> }> };
  }
}
