import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { EMPTY, catchError, finalize, forkJoin, switchMap, tap } from 'rxjs';
import { CUISINE_OPTIONS, CookBookDetail, DIFFICULTY_OPTIONS, labelOf } from '../../../cookbook/models/cookbook.model';
import { Review } from '../../models/review.model';
import { CatalogService } from '../../services/catalog.service';
import { CookingProgressService } from '../../services/cooking-progress.service';
import { StarRatingComponent } from '../../components/star-rating/star-rating.component';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { ToastService } from '../../../../shared/ui/toast/toast.service';
import { SecureSrcDirective } from '../../../../shared/directives/secure-src.directive';
import { DurationPipe } from '../../../../shared/pipes/duration.pipe';
import { FileSizePipe } from '../../../../shared/pipes/file-size.pipe';
import { extractErrorMessage } from '../../../../core/utils/http-error.util';
import { saveBlob } from '../../../../core/utils/download.util';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; book: CookBookDetail; reviews: Review[] };

/** Fiche d'un cookbook côté lecteur : présentation, téléchargement du PDF, ingrédients, étapes et avis. */
@Component({
  selector: 'app-book-detail',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, DatePipe, StarRatingComponent, IconComponent, SecureSrcDirective, DurationPipe, FileSizePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './book-detail.component.html',
  styleUrls: ['../../../cookbook/styles/studio.css', './book-detail.component.css']
})
export class BookDetailComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly catalogService = inject(CatalogService);
  private readonly progressService = inject(CookingProgressService);
  private readonly toast = inject(ToastService);

  readonly id = input.required<string>();

  protected readonly state = signal<LoadState>({ status: 'loading' });
  protected readonly downloading = signal(false);

  protected readonly book = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.book : null;
  });
  protected readonly reviews = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.reviews : [];
  });
  protected readonly loadError = computed(() => {
    const s = this.state();
    return s.status === 'error' ? s.message : null;
  });
  protected readonly cuisineLabel = computed(() => labelOf(CUISINE_OPTIONS, this.book()?.cuisine));
  protected readonly difficultyLabel = computed(() => labelOf(DIFFICULTY_OPTIONS, this.book()?.difficulty));
  protected readonly totalMinutes = computed(() => (this.book()?.steps ?? []).reduce((s, x) => s + (x.timerMinutes ?? 0), 0));
  protected readonly ingredients = computed(() => [...new Set((this.book()?.steps ?? []).flatMap((s) => s.ingredients))]);
  /** Étape où le lecteur s'est arrêté (progression sauvegardée), ou null. */
  protected readonly resumeStep = computed(() => {
    const book = this.book();
    if (!book) return null;
    const index = this.progressService.load(book.id).currentIndex;
    return index >= 0 && index < book.steps.length ? index + 1 : null;
  });

  constructor() {
    toObservable(this.id)
      .pipe(
        tap(() => this.state.set({ status: 'loading' })),
        switchMap((id) =>
          forkJoin({ book: this.catalogService.getById(id), reviews: this.catalogService.getReviews(id, 5) }).pipe(
            catchError((err) => {
              this.state.set({ status: 'error', message: extractErrorMessage(err, 'Unable to load this cookbook.') });
              return EMPTY;
            })
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe(({ book, reviews }) => this.state.set({ status: 'ready', book, reviews: reviews.content }));
  }

  protected coverUrl(): string | null {
    return this.book()?.hasCover ? this.catalogService.coverUrl(this.id()) : null;
  }

  downloadPdf(): void {
    const book = this.book();
    if (!book || this.downloading()) return;
    this.downloading.set(true);
    this.catalogService
      .downloadPdf(book.id)
      .pipe(finalize(() => this.downloading.set(false)), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          saveBlob(blob, book.pdfFileName ?? `${book.title}.pdf`);
          this.toast.success(book.drmProtected && !book.mine ? 'Your personal copy is downloading.' : 'Download started.');
        },
        error: (err) => this.toast.error(extractErrorMessage(err, 'Unable to download the PDF.'))
      });
  }
}
