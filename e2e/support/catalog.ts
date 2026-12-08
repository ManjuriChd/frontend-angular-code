import { expect, test as base, type Page, type Route } from '@playwright/test';

export interface ModelRow {
  id: number;
  modelName: string;
  provider: string;
  launchDate: string;
  useCase: string;
  globalUsage: number;
  reliabilityScore: number;
}

export interface SearchQuery {
  q: string;
  sortKey: string;
  sortDir: string;
  offset: number;
  limit: number;
}

export interface Suggestion {
  kind: string;
  value: string;
  score: number;
}

/** Small named catalog used by search, suggestion, and sort cases. */
export function namedRows(): ModelRow[] {
  return [
    {
      id: 1,
      modelName: 'Gemini 3',
      provider: 'Google',
      launchDate: '2025-03-01',
      useCase: 'Reasoning',
      globalUsage: 990,
      reliabilityScore: 96,
    },
    {
      id: 2,
      modelName: 'Llama 3.3',
      provider: 'Meta',
      launchDate: '2024-12-06',
      useCase: 'Chat',
      globalUsage: 870,
      reliabilityScore: 91,
    },
    {
      id: 3,
      modelName: 'Llama 4',
      provider: 'Meta',
      launchDate: '2025-04-05',
      useCase: 'Chat',
      globalUsage: 860,
      reliabilityScore: 93,
    },
    {
      id: 4,
      modelName: 'Mixtral 8x22B',
      provider: 'Mistral',
      launchDate: '2024-04-17',
      useCase: 'Code',
      globalUsage: 640,
      reliabilityScore: 88,
    },
    {
      id: 5,
      modelName: 'GPT-4o',
      provider: 'OpenAI',
      launchDate: '2024-05-13',
      useCase: 'Multimodal',
      globalUsage: 800,
      reliabilityScore: 94,
    },
  ];
}

/** Enough rows to fill two pages and require a scroll for the third. */
export function pagedRows(count = 130): ModelRow[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    modelName: `Paged ${String(index).padStart(3, '0')}`,
    provider: index % 3 === 0 ? 'OpenAI' : index % 3 === 1 ? 'Meta' : 'Google',
    launchDate: '2024-01-01',
    useCase: 'Chat',
    globalUsage: count - index,
    reliabilityScore: 50 + (index % 40),
  }));
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

export function suggestionsFor(rows: readonly ModelRow[], term: string): Suggestion[] {
  const query = term.trim().toLowerCase();
  if (!query || query.length > 200) {
    return [];
  }

  const models = unique(rows.map((row) => row.modelName)).filter((name) =>
    name.toLowerCase().includes(query),
  );
  const providers = unique(rows.map((row) => row.provider)).filter((name) =>
    name.toLowerCase().includes(query),
  );

  const score = (value: string): number => (value.toLowerCase().startsWith(query) ? 0.05 : 0.2);

  return [
    ...models.map((value) => ({ kind: 'model', value, score: score(value) })),
    ...providers.map((value) => ({ kind: 'provider', value, score: score(value) })),
  ]
    .sort((left, right) => left.score - right.score || left.value.localeCompare(right.value))
    .slice(0, 8);
}

export class Catalog {
  rows: ModelRow[] = namedRows();
  searchDelayMs = 0;
  suggestionDelayMs = 0;
  failSearch = false;
  failSuggestions = false;
  searchDetail = 'The search service is unavailable.';
  readonly searchQueries: SearchQuery[] = [];
  readonly suggestionQueries: string[] = [];

  constructor(private readonly page: Page) {}

  async install(): Promise<void> {
    await this.page.route('**/api/models**', (route) => this.handle(route));
  }

  private async handle(route: Route): Promise<void> {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/suggestions')) {
      await this.handleSuggestions(route, url);
      return;
    }

    await this.handleSearch(route, url);
  }

  private async handleSuggestions(route: Route, url: URL): Promise<void> {
    const term = url.searchParams.get('q') ?? '';
    this.suggestionQueries.push(term);
    if (this.suggestionDelayMs > 0) {
      await delay(this.suggestionDelayMs);
    }

    if (this.failSuggestions) {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        json: { detail: 'Suggestions failed.' },
      });
      return;
    }

    await route.fulfill({ json: suggestionsFor(this.rows, term) });
  }

  private async handleSearch(route: Route, url: URL): Promise<void> {
    const query: SearchQuery = {
      q: url.searchParams.get('q') ?? '',
      sortKey: url.searchParams.get('sortKey') ?? '',
      sortDir: url.searchParams.get('sortDir') ?? '',
      offset: Number(url.searchParams.get('offset') ?? 0),
      limit: Number(url.searchParams.get('limit') ?? 0),
    };
    this.searchQueries.push(query);
    if (this.searchDelayMs > 0) {
      await delay(this.searchDelayMs);
    }

    if (this.failSearch) {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        json: { detail: this.searchDetail },
      });
      return;
    }

    const matched = filterRows(this.rows, query.q);
    const ordered = sortRows(matched, query.sortKey, query.sortDir);
    await route.fulfill({
      json: {
        rows: ordered.slice(query.offset, query.offset + query.limit),
        total: ordered.length,
        offset: query.offset,
        limit: query.limit,
      },
    });
  }
}

function filterRows(rows: readonly ModelRow[], term: string): ModelRow[] {
  const query = term.trim().toLowerCase();
  if (!query) {
    return [...rows];
  }

  return rows.filter(
    (row) =>
      row.modelName.toLowerCase().includes(query) || row.provider.toLowerCase().includes(query),
  );
}

function sortRows(rows: ModelRow[], sortKey: string, sortDir: string): ModelRow[] {
  const direction = sortDir === 'asc' ? 1 : -1;
  const valueOf = (row: ModelRow): string | number => {
    switch (sortKey) {
      case 'modelName':
        return row.modelName.toLowerCase();
      case 'provider':
        return row.provider.toLowerCase();
      case 'launchDate':
        return row.launchDate;
      case 'useCase':
        return row.useCase.toLowerCase();
      case 'reliabilityScore':
        return row.reliabilityScore;
      default:
        return row.globalUsage;
    }
  };

  return [...rows].sort((left, right) => {
    const leftValue = valueOf(left);
    const rightValue = valueOf(right);
    if (leftValue < rightValue) {
      return -1 * direction;
    }
    if (leftValue > rightValue) {
      return 1 * direction;
    }
    return left.id - right.id;
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const test = base.extend<{ catalog: Catalog }>({
  catalog: [
    async ({ page }, use) => {
      const catalog = new Catalog(page);
      await catalog.install();
      await use(catalog);
    },
    { auto: true },
  ],
});

export { expect };

export function searchBox(page: Page) {
  return page.getByRole('combobox', { name: 'Search models or providers' });
}

export async function openGrid(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('.ig-shimmer')).toHaveCount(0);
  await expect(page.locator('.ig-summary-value')).toContainText(/Showing \d+ of \d+ records/);
}
