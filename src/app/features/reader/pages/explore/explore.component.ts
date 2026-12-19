import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { catchError, combineLatest, debounceTime, distinctUntilChanged, map, of, startWith, switchMap, tap } from 'rxjs';
import { CUISINE_OPTIONS, CookBookSummary, Cuisine } from '../../../cookbook/models/cookbook.model';
import { CatalogService } from '../../services/catalog.service';
import { CookbookCardComponent } from '../../../cookbook/components/cookbook-card/cookbook-card.component';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { extractErrorMessage } from '../../../../core/utils/http-error.util';

const PAGE_SIZE = 12;

/** Catalogue des cookbooks publiés (accès libre) — point d'entrée du lecteur vers le Cooking Mode. */
@Component({
  selector: 'app-explore',
  standalone: true,
  imports: [ReactiveFormsModule, CookbookCardComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './explore.component.html',
  styleUrls: ['../../../cookbook/styles/studio.css', './explore.component.css']
})
export class ExploreComponent {
  private readonly catalogService = inject(CatalogService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly cuisines = CUISINE_OPTIONS;
  protected readonly skeletons = Array.from({ length: 8 }, (_, i) => i);

  protected readonly searchControl = new FormControl('', { nonNullable: true });
  protected readonly cuisine = signal<Cuisine | null>(null);

  protected readonly books = signal<CookBookSummary[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly hasMore = computed(() => this.books().length < this.total());

  private page = 0;

  constructor() {
    // Toute modification des filtres relance la recherche depuis la page 0 (switchMap annule la précédente).
    combineLatest([
      this.searchControl.valueChanges.pipe(startWith(''), debounceTime(350), map((v) => v.trim()), distinctUntilChanged()),
      toObservable(this.cuisine)
    ])
      .pipe(
        tap(() => {
          this.page = 0;
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(([search, cuisine]) =>
          this.catalogService.search({ search, cuisine, page: 0, size: PAGE_SIZE }).pipe(
            catchError((err) => {
              this.error.set(extractErrorMessage(err, 'Unable to load cookbooks.'));
              return of(null);
            })
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe((page) => {
        this.loading.set(false);
        this.books.set(page?.content ?? []);
        this.total.set(page?.totalElements ?? 0);
      });
  }

  protected hasFilters(): boolean {
    return !!(this.searchControl.value.trim() || this.cuisine());
  }

  onCuisineChange(event: Event): void {
    this.cuisine.set(((event.target as HTMLSelectElement).value as Cuisine) || null);
  }

  loadMore(): void {
    if (this.loadingMore()) return;
    this.loadingMore.set(true);
    this.catalogService
      .search({ search: this.searchControl.value, cuisine: this.cuisine(), page: this.page + 1, size: PAGE_SIZE })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.page = page.page;
          this.books.update((list) => [...list, ...page.content.filter((b) => !list.some((x) => x.id === b.id))]);
          this.total.set(page.totalElements);
          this.loadingMore.set(false);
        },
        error: (err) => {
          this.error.set(extractErrorMessage(err));
          this.loadingMore.set(false);
        }
      });
  }

  clearFilters(): void {
    this.searchControl.setValue('');
    this.cuisine.set(null);
  }

  protected coverUrl(book: CookBookSummary): string | null {
    return book.hasCover ? this.catalogService.coverUrl(book.id) : null;
  }
}
