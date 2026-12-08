import { expect, openGrid, searchBox, test } from './support/catalog';

test('filters the grid from the text in the search box', async ({ page }) => {
  await openGrid(page);
  await searchBox(page).fill('lla');

  await expect(page.locator('.ig-summary-value')).toHaveText(
    'Showing 2 of 2 records: Most popular model in this view is Llama 3.3.',
  );
  await expect(page.locator('.ig-name')).toHaveText(['Llama 3.3', 'Llama 4']);
  await expect(page.locator('.ig-count')).toHaveText('2 rows (server-estimate)');
});

test('keeps the current rows visible until the search response arrives', async ({ page, catalog }) => {
  await openGrid(page);
  catalog.searchDelayMs = 1_200;
  await searchBox(page).fill('ghcdh');

  await expect(page.locator('.ig-summary-value')).toHaveText('Searching “ghcdh”…');
  await expect(page.locator('.ig-name').first()).toHaveText('Gemini 3');
  await expect(
    page.getByRole('heading', { name: 'No records found for the entered search text' }),
  ).toBeVisible();
  await expect(page.locator('.ig-name')).toHaveCount(0);
});

test('shows the empty-state message when nothing matches', async ({ page }) => {
  await openGrid(page);
  await searchBox(page).fill('ghcdh');

  await expect(
    page.getByRole('heading', { name: 'No records found for the entered search text' }),
  ).toBeVisible();
  await expect(page.locator('.ig-summary-value')).toHaveText(
    'No records found for the entered search text',
  );
  await expect(page.locator('.ig-count')).toHaveText('0 rows (server-estimate)');
});

test('loads the full catalog again when the search box is cleared', async ({ page, catalog }) => {
  await openGrid(page);
  await searchBox(page).fill('gpt');
  await expect(page.locator('.ig-name')).toHaveText(['GPT-4o']);

  await searchBox(page).fill('');

  await expect(page.locator('.ig-summary-value')).toHaveText(
    'Showing 5 of 5 records: Most popular model in this view is Gemini 3.',
  );
  expect(catalog.searchQueries.at(-1)).toMatchObject({ q: '', offset: 0 });
});

test('does not request suggestions for a blank or oversized query', async ({ page, catalog }) => {
  await openGrid(page);
  const box = searchBox(page);

  await box.fill('   ');
  await page.waitForTimeout(400);
  expect(catalog.suggestionQueries).toEqual([]);
  await expect(page.getByRole('listbox')).toHaveCount(0);

  await box.fill('a'.repeat(201));
  await expect(page.locator('.ig-summary-value')).toHaveText(
    'No records found for the entered search text',
  );
  expect(catalog.suggestionQueries).toEqual([]);
  expect(catalog.searchQueries.at(-1)?.q).toHaveLength(201);
});
