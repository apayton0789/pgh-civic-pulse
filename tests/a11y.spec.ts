import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test.describe("home page accessibility", () => {
  test("has no WCAG A/AA violations, including wcag22aa", async ({ page }) => {
    await page.goto("./");
    await page.waitForSelector('[data-testid="today-page"]');

    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });

  test("viewport allows user zoom", async ({ page }) => {
    await page.goto("./");
    const content = await page.locator('meta[name="viewport"]').getAttribute("content");
    expect(content).toBeTruthy();
    expect(content).not.toMatch(/maximum-scale\s*=\s*1/i);
    expect(content).not.toMatch(/user-scalable\s*=\s*no/i);
  });

  test("keyboard Tab focus is not obscured (WCAG 2.4.11)", async ({ page }) => {
    await page.goto("./");
    await page.waitForSelector('[data-testid="today-page"]');

    for (let step = 0; step < 60; step += 1) {
      await page.keyboard.press("Tab");

      const obscured = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body || el === document.documentElement) {
          return false;
        }

        const rect = el.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) {
          return false;
        }

        const samplePoints: Array<[number, number]> = [
          [rect.left + rect.width / 2, rect.top + rect.height / 2],
          [rect.left + Math.min(4, rect.width / 2), rect.top + Math.min(4, rect.height / 2)],
          [rect.right - Math.min(4, rect.width / 2), rect.top + Math.min(4, rect.height / 2)],
          [rect.left + Math.min(4, rect.width / 2), rect.bottom - Math.min(4, rect.height / 2)],
          [rect.right - Math.min(4, rect.width / 2), rect.bottom - Math.min(4, rect.height / 2)],
        ];

        const isVisibleAt = (x: number, y: number) => {
          if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) {
            return false;
          }
          const top = document.elementFromPoint(x, y);
          return Boolean(top && (el === top || el.contains(top) || top.contains(el)));
        };

        // WCAG 2.4.11: the focused component must not be entirely hidden.
        return !samplePoints.some(([x, y]) => isVisibleAt(x, y));
      });

      expect(obscured, `Focused element was entirely obscured after Tab step ${step + 1}`).toBe(false);
    }
  });
});
