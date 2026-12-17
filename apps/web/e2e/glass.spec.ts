import { expect, test } from "@playwright/test";
import { mockApi } from "./mock-api";
import { locales, screens, viewports } from "./screens";

const axeSource = require.resolve("axe-core/axe.min.js");

for (const screen of screens) {
  for (const viewport of viewports) {
    for (const locale of locales) {
      test(`${screen.name} ${viewport.name} ${locale}`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.addInitScript(
          ([key, value]) => localStorage.setItem(key, value),
          ["loopd_visitor_locale", locale],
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
        await expect(page).toHaveScreenshot(`${screen.name}-${viewport.name}-${locale}.png`, { fullPage: true });
      });
    }
  }
}

declare global {
  interface Window {
    axe: { run: (context: Element) => Promise<{ violations: Array<{ id: string; nodes: unknown[] }> }> };
  }
}
