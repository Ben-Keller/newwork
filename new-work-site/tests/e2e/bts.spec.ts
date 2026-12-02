import { expect, test } from '@playwright/test';
test('the smaller pinboard stays static and its photos do not navigate', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#work-gallery');
  const first = page.locator('.bts__frame').first();
  await first.scrollIntoViewIfNeeded();
  const restingTransform = await first.evaluate(element => getComputedStyle(element).transform);
  await first.hover();
  // The site's global reduced-motion rule uses 0.01ms for transition events.
  expect(await first.evaluate(element => parseFloat(getComputedStyle(element).transitionDuration))).toBeLessThanOrEqual(.00001);
  await expect(first).toHaveCSS('transform', restingTransform);
  const url = page.url();
  await first.click();
  await expect(page).toHaveURL(url);
  await expect(page.locator('[data-bts] a, [data-bts] button, .bts__frame[tabindex]')).toHaveCount(0);
  // The heading and board share the reel frame's left and right edges.
  const edges = await page.evaluate(() => {
    const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
    return { reelLeft: box('.reel__frame').left, reelRight: box('.reel__frame').right, btsLeft: box('[data-bts]').left, btsRight: box('[data-bts]').right, heading: box('.bts__header h2').left };
  });
  expect(edges.btsLeft).toBeCloseTo(edges.reelLeft, 0);
  expect(edges.btsRight).toBeCloseTo(edges.reelRight, 0);
  expect(edges.heading).toBeCloseTo(edges.reelLeft, 0);
});

test('the permanent pinboard replaces the grid and swatch even on old comparison URLs', async ({ page }) => {
  await page.goto('/?bts-layout=mosaic#work-gallery');
  const board = page.locator('[data-bts]');
  await expect(board).toHaveAttribute('data-bts-layout', 'pinboard');
  await expect(board.locator('.bts__frame')).toHaveCount(12);
  await expect(board.locator('.bts__storyboard img')).toHaveCount(1);
  await expect(page.locator('[data-bts-review], .bts__mosaic, img[src*="swatches"]')).toHaveCount(0);
  const sources = await board.locator('.bts__frame img').evaluateAll(images => images.map(image => image.getAttribute('src')));
  expect(new Set(sources).size).toBe(12);
  for (const image of await board.locator('img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
});
