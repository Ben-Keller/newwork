import { expect, test, type Page } from '@playwright/test';

// Feature Projects open each gallery card as a pop-up instead of a page. The
// fixture edit has none, so this runs against a build whose content sets a
// Project to Feature (for example a Sanity snapshot) and skips otherwise.
const featureCards = (page: Page) => page.locator('[data-project-grid] a[data-feature]');

const openGallery = async (page: Page) => {
  await page.goto('/#work-gallery', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-project-card]').first()).toBeAttached();
  test.skip(await featureCards(page).count() === 0, 'This build has no Feature Project in the gallery.');
};

test('a Feature card opens its photo over the darkened gallery and closes back to it', async ({ page }) => {
  await openGallery(page);
  const card = featureCards(page).filter({ has: page.locator('img') }).and(page.locator(':not([data-feature-embed]):not([data-feature-video])')).first();
  const label = await card.getAttribute('data-feature-label');
  const caption = await card.getAttribute('data-feature-caption');
  const startUrl = page.url();
  await card.scrollIntoViewIfNeeded();
  await card.click();

  const dialog = page.locator('[data-feature-dialog]');
  await expect(dialog).toBeVisible();
  expect(page.url()).toBe(startUrl);
  await expect(dialog.locator('img')).toBeVisible();
  await expect(dialog.locator('img')).toHaveAttribute('alt', (await card.getAttribute('data-feature-alt')) ?? '');
  if (label) await expect(dialog.locator('[data-feature-label]')).toHaveText(label);
  if (caption) await expect(dialog.locator('[data-feature-text]')).toHaveText(caption);
  expect(await dialog.evaluate((element) => getComputedStyle(element, '::backdrop').backgroundColor))
    .not.toBe('rgba(0, 0, 0, 0)');
  const scrollWhileOpen = await page.evaluate(() => scrollY);

  // Clicking outside the photo closes it, leaving the gallery where it was.
  const viewport = page.viewportSize()!;
  await page.mouse.click(6, viewport.height - 6);
  await expect(dialog).toBeHidden();
  expect(page.url()).toBe(startUrl);
  expect(await page.evaluate(() => scrollY)).toBe(scrollWhileOpen);
  await expect(card).toBeFocused();
  await expect(page.locator('html')).not.toHaveAttribute('data-feature-open');

  // Esc and the Close button close it too.
  await card.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await card.click();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
});

test('a Feature film plays in the pop-up and stops when it closes', async ({ page }) => {
  await openGallery(page);
  const film = featureCards(page).and(page.locator('[data-feature-embed], [data-feature-video]')).first();
  test.skip(await film.count() === 0, 'This build has no Feature film in the gallery.');
  await film.scrollIntoViewIfNeeded();
  await film.click();
  const dialog = page.locator('[data-feature-dialog]');
  await expect(dialog).toBeVisible();
  const player = dialog.locator('iframe, video');
  await expect(player).toHaveCount(1);
  if (await film.getAttribute('data-feature-embed')) {
    await expect(player).toHaveAttribute('src', /autoplay=1/u);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(dialog.locator('iframe, video')).toHaveCount(0);
});

test('Feature cards show their own client on the gallery board and keep a page link', async ({ page }) => {
  await openGallery(page);
  const card = featureCards(page).first();
  const label = await card.getAttribute('data-feature-label');
  await expect(card).toHaveAttribute('aria-haspopup', 'dialog');
  await expect(card).toHaveAttribute('href', /\/work\//u);
  if (label) {
    await expect(card.locator('xpath=ancestor::*[@data-project-card][1]')).toHaveAttribute('data-ticker-client', label);
  }
});
