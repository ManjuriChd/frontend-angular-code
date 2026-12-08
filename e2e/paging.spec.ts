import { expect, pagedRows, test } from './support/catalog';

test('prefetches the next page and loads the rest when the user scrolls', async ({ page, catalog }) => {
  catalog.rows = pagedRows();
  await page.goto('/');

  await expect(page.locator('.ig-count')).toHaveText('130 rows (server-estimate)');
  await expect(page.locator('.ig-summary-value')).toContainText(
    'Showing 100 of 130 records: Most popular model in this view is Paged 000.',
  );
  await expect.poll(() => catalog.searchQueries.map((query) => query.offset)).toEqual([0, 50]);
  await expect(page.locator('.ig-name', { hasText: 'Paged 040' })).toHaveCount(0);
  await expect(page.locator('.ig-name', { hasText: 'Paged 000' })).toBeVisible();

  await page.locator('.ig-scroller').evaluate((el) => {
    el.scrollTop = el.scrollHeight;
    el.dispatchEvent(new Event('scroll'));
  });

  await expect(page.locator('.ig-summary-value')).toContainText('Showing 130 of 130 records');
  await expect.poll(() => catalog.searchQueries.map((query) => query.offset)).toEqual([0, 50, 100]);
  expect(catalog.searchQueries.every((query) => query.limit === 50)).toBe(true);

  await page.locator('.ig-scroller').evaluate((el) => {
    el.scrollTop = 120 * 44;
    el.dispatchEvent(new Event('scroll'));
  });

  await expect(page.locator('.ig-name', { hasText: 'Paged 120' })).toBeVisible();
  await expect(page.locator('.ig-name', { hasText: 'Paged 000' })).toHaveCount(0);
  await expect(page.getByText('End of results')).toBeVisible();
});
