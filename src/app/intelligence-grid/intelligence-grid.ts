import { DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  Subject,
  Subscription,
  catchError,
  debounce,
  distinctUntilChanged,
  map,
  of,
  switchMap,
  timer,
} from 'rxjs';
import {
  COLUMNS,
  OVERSCAN,
  PAGE_SIZE,
  PREFETCH_ROWS,
  ROW_HEIGHT,
  type IntelligenceColumnKey,
  type IntelligenceRow,
  type SortDir,
  type SuggestionItem,
} from '../models/intelligence';
import { IntelligenceApi, readApiError } from '../services/intelligence-api';

interface QueryIntent {
  value: string;
  immediate: boolean;
}

@Component({
  selector: 'app-intelligence-grid',
  imports: [DecimalPipe],
  templateUrl: './intelligence-grid.html',
  styleUrl: './intelligence-grid.css',
})
export class IntelligenceGrid {
  private readonly api = inject(IntelligenceApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly queryIntent$ = new Subject<QueryIntent>();
  private readonly suggestIntent$ = new Subject<string>();

  protected readonly columns = COLUMNS;
  protected readonly shimmerRows = [1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly shimmerMore = [1, 2, 3];
  protected readonly shimmerBars = [1, 2, 3, 4, 5, 6];

  protected readonly rawSearch = signal('');
  protected readonly query = signal('');
  protected readonly sortKey = signal<IntelligenceColumnKey>('globalUsage');
  protected readonly sortDir = signal<SortDir>('desc');

  protected readonly rows = signal<IntelligenceRow[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly suggestions = signal<SuggestionItem[]>([]);
  protected readonly suggestionsLoading = signal(false);
  protected readonly suggestionsOpen = signal(false);
  protected readonly activeSuggestion = signal(0);

  protected readonly scrollStart = signal(0);
  protected readonly scrollEnd = signal(0);

  private readonly scroller = viewChild<ElementRef<HTMLElement>>('scroller');
  private searchSub: Subscription | null = null;
  private pageSub: Subscription | null = null;
  private searchToken = 0;
  private offset = 0;

  protected readonly hasMore = computed(() => this.rows().length < this.total());

  protected readonly visibleRows = computed(() =>
    this.rows().slice(this.scrollStart(), this.scrollEnd()),
  );

  protected readonly topPad = computed(() => this.scrollStart() * ROW_HEIGHT);

  protected readonly bottomPad = computed(() =>
    Math.max(0, (this.rows().length - this.scrollEnd()) * ROW_HEIGHT),
  );

  protected readonly smartSummary = computed(() => {
    if (this.loading() && this.rows().length > 0) {
      const term = this.query().trim();
      return term ? `Searching “${term}”…` : 'Searching…';
    }

    const loaded = this.rows();
    if (this.query().trim() && loaded.length === 0) {
      return 'No records found for the entered search text';
    }

    const top = loaded.reduce<IntelligenceRow | null>(
      (best, row) => (!best || row.globalUsage > best.globalUsage ? row : best),
      null,
    );
    const topName = top?.modelName ?? '—';
    return `Showing ${loaded.length.toLocaleString()} of ${this.total().toLocaleString()} records: Most popular model in this view is ${topName}.`;
  });

  protected readonly dropdownOpen = computed(
    () => this.suggestionsOpen() && (this.suggestionsLoading() || this.suggestions().length > 0),
  );

  constructor() {
    this.queryIntent$
      .pipe(
        debounce(({ immediate }) => (immediate ? of(undefined) : timer(300))),
        map(({ value }) => value.trim()),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((value) => {
        this.query.set(value);
        this.refresh();
      });

    this.suggestIntent$
      .pipe(
        debounce(() => timer(150)),
        map((value) => value.trim()),
        distinctUntilChanged(),
        switchMap((term) => {
          if (!term || term.length > 200) {
            return of([] as SuggestionItem[]);
          }
          this.suggestionsLoading.set(true);
          return this.api.suggest(term).pipe(catchError(() => of([] as SuggestionItem[])));
        }),
        takeUntilDestroyed(),
      )
      .subscribe((items) => {
        this.suggestions.set(items);
        this.activeSuggestion.set(0);
        this.suggestionsLoading.set(false);
      });

    afterRenderEffect(() => {
      this.rows();
      this.loading();
      this.loadingMore();
      this.scroller();
      this.recalcWindow();
      this.maybeLoadMore();
    });

    this.refresh();

    this.destroyRef.onDestroy(() => {
      this.searchSub?.unsubscribe();
      this.pageSub?.unsubscribe();
    });
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.rawSearch.set(value);
    this.suggestionsOpen.set(value.trim().length > 0);
    this.queryIntent$.next({ value, immediate: false });
    this.suggestIntent$.next(value);
  }

  protected onSearchFocus(): void {
    if (this.rawSearch().trim()) {
      this.suggestionsOpen.set(true);
    }
  }

  protected onSearchBlur(): void {
    this.suggestionsOpen.set(false);
  }

  protected onSearchKeydown(event: KeyboardEvent): void {
    const items = this.suggestions();
    const open = this.dropdownOpen() && items.length > 0;

    if (event.key === 'ArrowDown' && open) {
      event.preventDefault();
      this.activeSuggestion.update((index) => Math.min(items.length - 1, index + 1));
      return;
    }

    if (event.key === 'ArrowUp' && open) {
      event.preventDefault();
      this.activeSuggestion.update((index) => Math.max(0, index - 1));
      return;
    }

    if (event.key === 'Enter' && open) {
      event.preventDefault();
      const item = items[this.activeSuggestion()];
      if (item) {
        this.applySuggestion(item);
      }
      return;
    }

    if (event.key === 'Escape') {
      this.suggestionsOpen.set(false);
    }
  }

  protected applySuggestion(item: SuggestionItem): void {
    this.rawSearch.set(item.value);
    this.suggestionsOpen.set(false);
    this.queryIntent$.next({ value: item.value, immediate: true });
  }

  protected setSort(key: IntelligenceColumnKey): void {
    if (this.sortKey() === key) {
      this.sortDir.update((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortKey.set(key);
      this.sortDir.set('asc');
    }
    this.refresh();
  }

  protected sortIndicator(key: IntelligenceColumnKey): string {
    if (this.sortKey() !== key) {
      return '';
    }
    return this.sortDir() === 'asc' ? '↑' : '↓';
  }

  protected suggestionId(index: number): string {
    return `suggestion-${index}`;
  }

  protected onScroll(): void {
    this.recalcWindow();
    this.maybeLoadMore();
  }

  protected refresh(): void {
    this.pageSub?.unsubscribe();
    this.searchSub?.unsubscribe();
    const token = ++this.searchToken;
    this.loading.set(true);
    this.loadingMore.set(false);
    this.error.set(null);
    this.offset = 0;

    this.searchSub = this.api
      .search({
        q: this.query(),
        sortKey: this.sortKey(),
        sortDir: this.sortDir(),
        offset: 0,
        limit: PAGE_SIZE,
      })
      .subscribe({
        next: (page) => {
          if (token !== this.searchToken) {
            return;
          }
          this.rows.set(page.rows);
          this.total.set(page.total);
          this.offset = page.rows.length;
          this.loading.set(false);
        },
        error: (error: unknown) => {
          if (token !== this.searchToken) {
            return;
          }
          this.rows.set([]);
          this.total.set(0);
          this.offset = 0;
          this.error.set(readApiError(error));
          this.loading.set(false);
        },
      });
  }

  private maybeLoadMore(): void {
    const el = this.scroller()?.nativeElement;
    if (!el || !this.hasMore() || this.loading() || this.loadingMore()) {
      return;
    }

    const buffer = this.rows().length - this.scrollEnd();
    if (buffer < PREFETCH_ROWS) {
      this.fetchNextPage();
    }
  }

  private fetchNextPage(): void {
    if (this.loading() || this.loadingMore() || !this.hasMore()) {
      return;
    }

    const token = this.searchToken;
    this.loadingMore.set(true);
    this.pageSub?.unsubscribe();
    this.pageSub = this.api
      .search({
        q: this.query(),
        sortKey: this.sortKey(),
        sortDir: this.sortDir(),
        offset: this.offset,
        limit: PAGE_SIZE,
      })
      .subscribe({
        next: (page) => {
          if (token !== this.searchToken) {
            return;
          }
          this.rows.update((current) => current.concat(page.rows));
          this.total.set(page.total);
          this.offset += page.rows.length;
          this.loadingMore.set(false);
        },
        error: (error: unknown) => {
          if (token !== this.searchToken) {
            return;
          }
          this.error.set(readApiError(error));
          this.loadingMore.set(false);
        },
      });
  }

  private recalcWindow(): void {
    const el = this.scroller()?.nativeElement;
    const total = this.rows().length;
    if (!el || total === 0) {
      this.scrollStart.set(0);
      this.scrollEnd.set(0);
      return;
    }

    const rawStart = Math.floor(el.scrollTop / ROW_HEIGHT) - OVERSCAN;
    const rawEnd = Math.ceil((el.scrollTop + el.clientHeight) / ROW_HEIGHT) + OVERSCAN;
    const start = Math.max(0, rawStart);
    const end = Math.min(total, Math.max(start, rawEnd));
    this.scrollStart.set(start);
    this.scrollEnd.set(end);
  }
}
