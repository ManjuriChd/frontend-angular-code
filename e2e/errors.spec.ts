import { expect, test } from './support/catalog';

test('shows the API error and retries the search', async ({ page, catalog }) => {
  catalog.failSearch = true;
  catalog.searchDetail = 'The search service is unavailable.';
  await page.goto('/');

  const alert = page.getByRole('alert');
  await expect(alert).toContainText('The search service is unavailable.');
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await expect(page.locator('.ig-row')).toHaveCount(0);

  catalog.failSearch = false;
  await page.getByRole('button', { name: 'Try again' }).click();

  await expect(alert).toBeHidden();
  await expect(page.locator('.ig-name').first()).toHaveText('Gemini 3');
  await expect(page.locator('.ig-summary-value')).toContainText('Showing 5 of 5 records');
});
