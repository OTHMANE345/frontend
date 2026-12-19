import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, finalize, forkJoin, of, switchMap, tap } from 'rxjs';
import { CookBookDetail } from '../../../cookbook/models/cookbook.model';
import { Review } from '../../models/review.model';
import { CatalogService } from '../../services/catalog.service';
import { CookingProgressService } from '../../services/cooking-progress.service';
import { StarRatingComponent } from '../../components/star-rating/star-rating.component';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { ToastService } from '../../../../shared/ui/toast/toast.service';
import { SecureSrcDirective } from '../../../../shared/directives/secure-src.directive';
import { DurationPipe } from '../../../../shared/pipes/duration.pipe';
import { applyServerErrors, extractErrorMessage } from '../../../../core/utils/http-error.util';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; book: CookBookDetail; reviews: Review[] };

const RATING_LABELS = ['', 'Not for me', 'Could be better', 'Good', 'Delicious', "Chef's kiss!"];

/** Fin de recette : félicitations + avis du lecteur (création ou modification) + derniers avis. */
@Component({
  selector: 'app-cooking-done',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, DatePipe, StarRatingComponent, IconComponent, SecureSrcDirective, DurationPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cooking-done.component.html',
  styleUrls: ['../../styles/kitchen.css', './cooking-done.component.css']
})
export class CookingDoneComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly catalogService = inject(CatalogService);
  private readonly progressService = inject(CookingProgressService);
  private readonly toast = inject(ToastService);

  readonly id = input.required<string>();

  protected readonly state = signal<LoadState>({ status: 'loading' });
  protected readonly myReview = signal<Review | null>(null);
  protected readonly editing = signal(true);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);
  protected readonly currentRating = signal(0);

  protected readonly form = this.fb.nonNullable.group({
    rating: [0, [Validators.min(1), Validators.max(5)]],
    comment: ['', [Validators.maxLength(1000)]]
  });

  protected readonly book = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.book : null;
  });
  protected readonly reviews = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.reviews.filter((r) => !r.mine) : [];
  });
  protected readonly loadError = computed(() => {
    const s = this.state();
    return s.status === 'error' ? s.message : null;
  });
  protected readonly totalMinutes = computed(() => (this.book()?.steps ?? []).reduce((sum, s) => sum + (s.timerMinutes ?? 0), 0));
  protected readonly ratingLabel = computed(() => RATING_LABELS[this.currentRating()] ?? '');

  constructor() {
    toObservable(this.id)
      .pipe(
        tap(() => this.state.set({ status: 'loading' })),
        switchMap((id) =>
          this.catalogService.getById(id).pipe(
            // L'auteur ne peut pas se noter : inutile de charger "mon avis".
            switchMap((book) =>
              forkJoin({
                book: of(book),
                mine: book.mine ? of(null) : this.catalogService.getMyReview(id),
                reviews: this.catalogService.getReviews(id, 5)
              })
            ),
            catchError((err) => {
              this.state.set({ status: 'error', message: extractErrorMessage(err, 'Unable to load this recipe.') });
              return EMPTY;
            })
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe(({ book, mine, reviews }) => {
        this.myReview.set(mine);
        this.editing.set(!mine);
        if (mine) this.form.setValue({ rating: mine.rating, comment: mine.comment ?? '' });
        this.currentRating.set(this.form.controls.rating.value);
        this.state.set({ status: 'ready', book, reviews: reviews.content });
      });

    this.form.controls.rating.valueChanges.pipe(takeUntilDestroyed()).subscribe((v) => this.currentRating.set(v));
  }

  protected coverUrl(): string | null {
    return this.book()?.hasCover ? this.catalogService.coverUrl(this.id()) : null;
  }

  edit(): void {
    this.editing.set(true);
  }

  cancelEdit(): void {
    const mine = this.myReview();
    if (mine) this.form.setValue({ rating: mine.rating, comment: mine.comment ?? '' });
    this.editing.set(false);
  }

  submit(): void {
    if (this.submitting()) return;
    this.submitError.set(null);
    if (this.form.controls.rating.value < 1) {
      this.form.controls.rating.markAsTouched();
      this.submitError.set('Please choose a rating from 1 to 5 stars.');
      return;
    }
    if (this.form.invalid) return;

    const { rating, comment } = this.form.getRawValue();
    this.submitting.set(true);
    this.catalogService
      .saveMyReview(this.id(), { rating, comment: comment.trim() || null })
      .pipe(finalize(() => this.submitting.set(false)), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (review) => {
          const isUpdate = !!this.myReview();
          this.myReview.set(review);
          this.editing.set(false);
          this.form.markAsPristine();
          this.toast.success(isUpdate ? 'Your review has been updated.' : 'Thanks for sharing your review!');
        },
        error: (err) => {
          applyServerErrors(this.form, err);
          this.submitError.set(extractErrorMessage(err, 'Unable to save your review.'));
        }
      });
  }

  cookAgain(): void {
    this.progressService.clear(this.id());
    this.router.navigate(['/cook', this.id()]);
  }
}
