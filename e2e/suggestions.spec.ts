import { expect, openGrid, searchBox, test } from './support/catalog';

test('shows type-ahead suggestions while the search text is entered', async ({ page, catalog }) => {
  await openGrid(page);
  catalog.suggestionDelayMs = 700;
  await searchBox(page).fill('lla');

  await expect(page.getByText('Predicting suggestions…')).toBeVisible();
  await expect(page.getByRole('option', { name: /Llama 3\.3/ })).toBeVisible();
  await expect(page.getByRole('option', { name: /Llama 4/ })).toBeVisible();
  await expect(page.getByText('Predicting suggestions…')).toBeHidden();
  await expect(page.getByRole('combobox')).toHaveAttribute('aria-expanded', 'true');
  expect(catalog.suggestionQueries).toEqual(['lla']);
});

test('applies a suggestion from a click and searches that name', async ({ page, catalog }) => {
  await openGrid(page);
  const box = searchBox(page);
  await box.fill('lla');
  await page.getByRole('option', { name: /Llama 4/ }).click();

  await expect(box).toHaveValue('Llama 4');
  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(page.locator('.ig-name')).toHaveText(['Llama 4']);
  expect(catalog.searchQueries.at(-1)).toMatchObject({ q: 'Llama 4', offset: 0 });
});

test('moves the active suggestion with the arrow keys and applies it with Enter', async ({ page }) => {
  await openGrid(page);
  const box = searchBox(page);
  await box.fill('lla');

  await expect(page.getByRole('option', { selected: true })).toContainText('Llama 3.3');
  await box.press('ArrowDown');
  await expect(page.getByRole('option', { selected: true })).toContainText('Llama 4');
  await box.press('ArrowUp');
  await expect(page.getByRole('option', { selected: true })).toContainText('Llama 3.3');
  await box.press('Enter');

  await expect(box).toHaveValue('Llama 3.3');
  await expect(page.locator('.ig-name')).toHaveText(['Llama 3.3']);
  await expect(page.getByRole('listbox')).toBeHidden();
});

test('closes the suggestion list on Escape without changing the typed text', async ({ page }) => {
  await openGrid(page);
  const box = searchBox(page);
  await box.fill('lla');
  await expect(page.getByRole('listbox')).toBeVisible();

  await box.press('Escape');

  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(box).toHaveValue('lla');
  await expect(box).toHaveAttribute('aria-expanded', 'false');
});

test('hides suggestions on blur and shows them again on focus without a new request', async ({
  page,
  catalog,
}) => {
  await openGrid(page);
  const box = searchBox(page);
  await box.fill('meta');
  await expect(page.getByRole('option', { name: /Meta/ })).toBeVisible();
  const calls = catalog.suggestionQueries.length;

  await page.getByRole('heading', { name: 'Intelligence Grid' }).click();
  await expect(page.getByRole('listbox')).toBeHidden();

  await box.focus();
  await expect(page.getByRole('option', { name: /Meta/ })).toBeVisible();
  expect(catalog.suggestionQueries.length).toBe(calls);
});

test('leaves the grid usable when suggestions fail', async ({ page, catalog }) => {
  await openGrid(page);
  catalog.failSuggestions = true;
  await searchBox(page).fill('lla');

  await expect(page.locator('.ig-name')).toHaveText(['Llama 3.3', 'Llama 4']);
  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('offers a provider suggestion and filters the grid to that provider', async ({ page }) => {
  await openGrid(page);
  await searchBox(page).fill('open');
  await page.getByRole('option', { name: /OpenAI/ }).click();

  await expect(searchBox(page)).toHaveValue('OpenAI');
  await expect(page.locator('.ig-name')).toHaveText(['GPT-4o']);
});
