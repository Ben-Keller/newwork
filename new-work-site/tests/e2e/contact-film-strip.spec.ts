import { expect, test } from '@playwright/test';

test('Contact film strip tints the page per frame, resets on leave and stays within the viewport', async ({ page, isMobile }) => {
  await page.goto('/contact');
  const strip = page.locator('[data-film-strip]');
  await expect(strip).toBeVisible();
  const tints = await page.locator('[data-film-strip] .film-strip__set:first-child [data-film-tint]').evaluateAll(frames => frames.map(frame => (frame as HTMLElement).dataset.filmTint));
  expect(tints.length).toBeGreaterThan(2);
  expect(new Set(tints).size).toBe(tints.length);
  // The duplicate loop is hidden from assistive technology and the tab order.
  await expect(page.locator('.film-strip__set[aria-hidden="true"] a[tabindex="-1"]')).toHaveCount(tints.length);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  test.skip(isMobile, 'Tint follows hover and keyboard focus on desktop.');
  const canvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.locator('[data-film-strip] a').first().focus();
  await expect.poll(() => page.evaluate(() => document.body.style.getPropertyValue('--page-background'))).toBe(tints[0]);
  await page.locator('textarea[name="message"]').focus();
  await expect.poll(() => page.evaluate(() => document.body.style.getPropertyValue('--page-background'))).toBe('');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(canvas);
});
