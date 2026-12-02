import { expect, test } from '@playwright/test';

test('Contact film strip tints the page per frame, resets on leave and stays within the viewport', async ({ page, isMobile }) => {
  await page.goto('/contact');
  const strip = page.locator('[data-film-strip]');
  await expect(strip).toBeVisible();
  const tints = await page.locator('[data-film-strip] [data-film-slot] [data-film-tint]').evaluateAll(frames => frames.map(frame => (frame as HTMLElement).dataset.filmTint));
  expect(tints.length).toBeGreaterThan(2);
  expect(new Set(tints).size).toBe(tints.length);
  // The strip itself never moves.
  expect(await strip.evaluate(el => getComputedStyle(el.querySelector('.film-strip__set')!).animationName)).toBe('none');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  test.skip(isMobile, 'Tint follows hover and keyboard focus on desktop.');
  const canvas = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.locator('[data-film-strip] a').first().focus();
  await expect.poll(() => page.evaluate(() => document.body.style.getPropertyValue('--contact-tint'))).toBe(tints[0]);
  await page.locator('textarea[name="message"]').focus();
  await expect.poll(() => page.evaluate(() => document.body.style.getPropertyValue('--contact-tint'))).toBe('');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(canvas);
});

test('Contact film strip slowly swaps pieces in place, and holds still for reduced motion', async ({ page }) => {
  const labels = () => page.locator('[data-film-slot] > .film-strip__frame').evaluateAll(frames => frames.map(frame => frame.getAttribute('aria-label')).join('|'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/contact');
  test.skip(!(await page.locator('template[data-film-reserve]').count()), 'Needs more gallery pieces than slots.');
  const still = await labels();
  await page.waitForTimeout(4500);
  expect(await labels()).toBe(still);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await page.mouse.move(5, 600);
  const before = await labels();
  await expect.poll(labels, { timeout: 12000 }).not.toBe(before);
  // A swap leaves exactly one frame per slot once the dissolve finishes.
  await expect.poll(() => page.locator('[data-film-slot]').evaluateAll(slots => slots.every(slot => slot.children.length === 1)), { timeout: 4000 }).toBe(true);
});

test('enquiry fields show focus through their own border, without an outline rectangle', async ({ page }) => {
  await page.goto('/contact');
  const brief = page.locator('textarea[name="message"]');
  await brief.focus();
  await expect(brief).toHaveCSS('outline-style', 'none');
  await expect(brief).toHaveCSS('border-top-color', 'rgb(16, 16, 16)');
});
