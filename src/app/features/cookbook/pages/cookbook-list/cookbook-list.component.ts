import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Params, Router, RouterLink } from '@angular/router';
import { Observable, Subject, catchError, debounceTime, distinctUntilChanged, map, of, startWith, switchMap, combineLatest } from 'rxjs';
import { Page } from '../../../../core/models/page.model';
import { extractErrorMessage } from '../../../../core/utils/http-error.util';
import {
  CUISINE_OPTIONS,
  CookBookQuery,
  CookBookStatus,
  CookBookSummary,
  Cuisine,
  SORT_OPTIONS
} from '../../models/cookbook.model';
import { CookBookService } from '../../services/cookbook.service';
import { CookbookCardComponent } from '../../components/cookbook-card/cookbook-card.component';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';

type ListState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; page: Page<CookBookSummary> };

const PAGE_SIZE = 12;
const DEFAULT_SORT = SORT_OPTIONS[0].value;
const STATUSES: readonly CookBookStatus[] = ['DRAFT', 'PUBLISHED'];

/**
 * Liste paginée des cookbooks de l'utilisateur.
 * Les filtres sont stockés dans l'URL (?q=&cuisine=&status=&sort=&page=) :
 * la page est partageable, et les boutons Précédent/Suivant du navigateur fonctionnent.
 */
@Component({
  selector: 'app-cookbook-list',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, CookbookCardComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cookbook-list.component.html',
  styleUrls: ['../../styles/studio.css', './cookbook-list.component.css']
})
export class CookbookListComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly cookBookService = inject(CookBookService);

  protected readonly cuisines = CUISINE_OPTIONS;
  protected readonly sortOptions = SORT_OPTIONS;
  protected readonly statusTabs: { value: CookBookStatus | null; label: string }[] = [
    { value: null, label: 'All' },
    { value: 'DRAFT', label: 'Drafts' },
    { value: 'PUBLISHED', label: 'Published' }
  ];
  protected readonly skeletons = Array.from({ length: 8 }, (_, i) => i);

  private readonly reload$ = new Subject<void>();

  protected readonly query = toSignal(this.route.queryParamMap.pipe(map(parseQuery)), { requireSync: true });
  protected readonly searchControl = new FormControl(this.query().search ?? '', { nonNullable: true });

  protected readonly state = toSignal(
    combineLatest([this.route.queryParamMap.pipe(map(parseQuery)), this.reload$.pipe(startWith(undefined))]).pipe(
      switchMap(([query]) => this.load(query))
    ),
    { initialValue: { status: 'loading' } as ListState }
  );

  protected readonly page = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.page : null;
  });
  protected readonly errorText = computed(() => {
    const s = this.state();
    return s.status === 'error' ? s.message : null;
  });
  protected readonly hasFilters = computed(() => {
    const q = this.query();
    return !!(q.search || q.cuisine || q.status);
  });
  /** Numéros de pages affichés autour de la page courante (fenêtre de 5). */
  protected readonly pageNumbers = computed(() => {
    const p = this.page();
    if (!p || p.totalPages <= 1) return [];
    const start = Math.max(0, Math.min(p.page - 2, p.totalPages - 5));
    return Array.from({ length: Math.min(5, p.totalPages) }, (_, i) => start + i);
  });

  constructor() {
    this.searchControl.valueChanges
      .pipe(debounceTime(350), map((v) => v.trim()), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((search) => this.updateQuery({ q: search || null, page: null }, true));

    // Garde le champ de recherche synchronisé avec l'URL (bouton Précédent du navigateur).
    effect(() => {
      const search = this.query().search ?? '';
      if (search !== this.searchControl.value.trim()) {
        this.searchControl.setValue(search, { emitEvent: false });
      }
    });
  }

  onCuisineChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.updateQuery({ cuisine: value || null, page: null });
  }

  onSortChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.updateQuery({ sort: value === DEFAULT_SORT ? null : value, page: null });
  }

  setStatus(status: CookBookStatus | null): void {
    this.updateQuery({ status, page: null });
  }

  goToPage(page: number): void {
    this.updateQuery({ page: page > 0 ? page + 1 : null }); // 1-based dans l'URL, plus lisible
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  clearFilters(): void {
    this.searchControl.setValue('', { emitEvent: false });
    this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  protected coverUrl(book: CookBookSummary): string | null {
    return book.hasCover ? this.cookBookService.coverUrl(book.id, book.updatedAt ?? book.createdAt) : null;
  }

  retry(): void {
    this.reload$.next();
  }

  private load(query: CookBookQuery): Observable<ListState> {
    return this.cookBookService.search(query).pipe(
      map((page): ListState => ({ status: 'ready', page })),
      catchError((err) => of<ListState>({ status: 'error', message: extractErrorMessage(err, 'Unable to load your cookbooks.') })),
      startWith<ListState>({ status: 'loading' })
    );
  }

  private updateQuery(params: Params, replaceUrl = false): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: params, queryParamsHandling: 'merge', replaceUrl });
  }
}

/** Lit et VALIDE les paramètres d'URL (une URL modifiée à la main ne doit rien casser). */
function parseQuery(params: ParamMap): CookBookQuery {
  const cuisine = params.get('cuisine');
  const status = params.get('status');
  const sort = params.get('sort');
  const page = Number(params.get('page'));
  return {
    search: params.get('q'),
    cuisine: CUISINE_OPTIONS.some((c) => c.value === cuisine) ? (cuisine as Cuisine) : null,
    status: STATUSES.includes(status as CookBookStatus) ? (status as CookBookStatus) : null,
    sort: SORT_OPTIONS.some((s) => s.value === sort) ? sort! : DEFAULT_SORT,
    page: Number.isInteger(page) && page > 1 ? page - 1 : 0,
    size: PAGE_SIZE
  };
}
