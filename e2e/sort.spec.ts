import { expect, openGrid, test } from './support/catalog';

test('starts sorted by global usage descending', async ({ page }) => {
  await openGrid(page);

  await expect(page.getByRole('button', { name: 'Global Usage' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await expect(page.getByRole('button', { name: 'Model Name' })).toHaveAttribute('aria-sort', 'none');
  await expect(page.locator('.ig-name').first()).toHaveText('Gemini 3');
});

test('toggles the current column and sorts a different column ascending first', async ({
  page,
  catalog,
}) => {
  await openGrid(page);

  await page.getByRole('button', { name: 'Global Usage' }).click();
  await expect(page.getByRole('button', { name: 'Global Usage' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  await expect(page.locator('.ig-name').first()).toHaveText('Mixtral 8x22B');
  expect(catalog.searchQueries.at(-1)).toMatchObject({
    sortKey: 'globalUsage',
    sortDir: 'asc',
    offset: 0,
  });

  await page.getByRole('button', { name: 'Launch Date' }).click();
  await expect(page.getByRole('button', { name: 'Launch Date' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
  await expect(page.getByRole('button', { name: 'Global Usage' })).toHaveAttribute('aria-sort', 'none');
  await expect(page.locator('.ig-name').first()).toHaveText('Mixtral 8x22B');
  expect(catalog.searchQueries.at(-1)).toMatchObject({
    sortKey: 'launchDate',
    sortDir: 'asc',
    q: '',
  });

  await page.getByRole('button', { name: 'Model Name' }).click();
  await page.getByRole('button', { name: 'Model Name' }).click();
  await expect(page.getByRole('button', { name: 'Model Name' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await expect(page.locator('.ig-name').first()).toHaveText('Mixtral 8x22B');
  expect(catalog.searchQueries.at(-1)).toMatchObject({ sortKey: 'modelName', sortDir: 'desc' });
});

test('keeps the current rows on screen while a new sort is loading', async ({ page, catalog }) => {
  await openGrid(page);
  catalog.searchDelayMs = 800;

  await page.getByRole('button', { name: 'Reliability Score' }).click();

  await expect(page.locator('.ig-summary-value')).toHaveText('Searching…');
  await expect(page.locator('.ig-name').first()).toHaveText('Gemini 3');
  await expect(page.locator('.ig-name').first()).toHaveText('Mixtral 8x22B');
  await expect(page.getByRole('button', { name: 'Reliability Score' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
});
