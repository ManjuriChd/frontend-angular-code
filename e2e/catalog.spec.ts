import { expect, openGrid, test } from './support/catalog';

test('shows the Intelligence Grid shell', async ({ page, catalog }) => {
  catalog.rows = [];
  catalog.searchDelayMs = 1_500;
  await page.goto('/');

  await expect(page).toHaveTitle('Intelligence Grid');
  await expect(page.getByRole('heading', { name: 'Intelligence Grid', level: 1 })).toBeVisible();
  await expect(
    page.getByText('Virtualized, server-paginated grid designed for 5M rows.'),
  ).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Search', level: 2 })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Search models or providers' })).toBeVisible();
  await expect(page.locator('.ig-shimmer').first()).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'No records found for the entered search text' }),
  ).toHaveCount(0);

  for (const label of [
    'Model Name',
    'Provider',
    'Launch Date',
    'Use Case',
    'Global Usage',
    'Reliability Score',
  ]) {
    await expect(page.getByRole('button', { name: label })).toBeVisible();
  }

  await expect(
    page.getByRole('heading', { name: 'No records found for the entered search text' }),
  ).toBeVisible();
});

test('renders the first catalog page and the smart summary', async ({ page, catalog }) => {
  await openGrid(page);

  await expect(page.locator('.ig-count')).toHaveText('5 rows (server-estimate)');
  await expect(page.locator('.ig-summary-value')).toHaveText(
    'Showing 5 of 5 records: Most popular model in this view is Gemini 3.',
  );

  const first = page.locator('.ig-row').first();
  await expect(first.locator('.ig-name')).toHaveText('Gemini 3');
  await expect(first).toContainText('Google');
  await expect(first).toContainText('2025-03-01');
  await expect(first).toContainText('Reasoning');
  await expect(first).toContainText('990');
  await expect(first).toContainText('96');
  await expect(page.getByText('End of results')).toBeVisible();

  expect(catalog.searchQueries[0]).toMatchObject({
    q: '',
    sortKey: 'globalUsage',
    sortDir: 'desc',
    offset: 0,
    limit: 50,
  });
});

test('shows the empty catalog message when the server returns no rows', async ({ page, catalog }) => {
  catalog.rows = [];
  await openGrid(page);

  await expect(
    page.getByRole('heading', { name: 'No records found for the entered search text' }),
  ).toBeVisible();
  await expect(page.locator('.ig-summary-value')).toHaveText(
    'Showing 0 of 0 records: Most popular model in this view is —.',
  );
  await expect(page.locator('.ig-count')).toHaveText('0 rows (server-estimate)');
});
