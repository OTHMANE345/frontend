import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, Observable, catchError, finalize, switchMap, tap } from 'rxjs';
import { CUISINE_OPTIONS, CookBookDetail, DIFFICULTY_OPTIONS, labelOf } from '../../models/cookbook.model';
import { CookBookService } from '../../services/cookbook.service';
import { extractErrorMessage } from '../../../../core/utils/http-error.util';
import { StatusBadgeComponent } from '../../components/status-badge/status-badge.component';
import { PublishStepperComponent } from '../../components/publish-stepper/publish-stepper.component';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { ToastService } from '../../../../shared/ui/toast/toast.service';
import { SecureSrcDirective } from '../../../../shared/directives/secure-src.directive';
import { DurationPipe } from '../../../../shared/pipes/duration.pipe';
import { FileSizePipe } from '../../../../shared/pipes/file-size.pipe';
import { CustomButtonComponent } from '../../../../shared/custom-components/custom-button/custom-button.component';
import { CustomAlertComponent } from '../../../../shared/custom-components/custom-alert/custom-alert.component';

type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; book: CookBookDetail };
type Action = 'publish' | 'delete' | 'download';

@Component({
  selector: 'app-cookbook-detail',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    DatePipe,
    StatusBadgeComponent,
    PublishStepperComponent,
    IconComponent,
    SecureSrcDirective,
    DurationPipe,
    FileSizePipe,
    CustomButtonComponent,
    CustomAlertComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cookbook-detail.component.html',
  styleUrls: ['../../styles/studio.css', './cookbook-detail.component.css']
})
export class CookbookDetailComponent {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cookBookService = inject(CookBookService);
  private readonly toast = inject(ToastService);

  /** Paramètre de route :id */
  readonly id = input.required<string>();

  protected readonly state = signal<LoadState>({ status: 'loading' });
  protected readonly pending = signal<Action | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly coverFailed = signal(false);

  protected readonly book = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.book : null;
  });
  protected readonly loadError = computed(() => {
    const s = this.state();
    return s.status === 'error' ? s.message : null;
  });
  protected readonly cuisineLabel = computed(() => labelOf(CUISINE_OPTIONS, this.book()?.cuisine));
  protected readonly difficultyLabel = computed(() => labelOf(DIFFICULTY_OPTIONS, this.book()?.difficulty));
  protected readonly totalMinutes = computed(() =>
    (this.book()?.steps ?? []).reduce((sum, s) => sum + (s.timerMinutes ?? 0), 0)
  );
  protected readonly coverUrl = computed(() => {
    const b = this.book();
    return b?.hasCover ? this.cookBookService.coverUrl(b.id, b.updatedAt ?? b.createdAt) : null;
  });

  constructor() {
    toObservable(this.id)
      .pipe(
        tap(() => this.state.set({ status: 'loading' })),
        switchMap((id) =>
          this.cookBookService.getById(id).pipe(
            catchError((err) => {
              this.state.set({ status: 'error', message: extractErrorMessage(err, 'Unable to load this cookbook.') });
              return EMPTY;
            })
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe((book) => this.state.set({ status: 'ready', book }));
  }

  protected stepImageUrl(stepId: string): string {
    return this.cookBookService.stepImageUrl(this.id(), stepId);
  }

  publish(): void {
    this.run('publish', this.cookBookService.publish(this.id()), (book) => {
      this.state.set({ status: 'ready', book });
      this.toast.success('Your cookbook is published!');
    });
  }

  downloadPdf(): void {
    const book = this.book();
    if (!book) return;
    this.run('download', this.cookBookService.downloadPdf(book.id), (blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = book.pdfFileName ?? `${book.title}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  delete(): void {
    const book = this.book();
    if (!book || !confirm(`Delete "${book.title}"? This cannot be undone.`)) return;
    this.run('delete', this.cookBookService.delete(book.id), () => {
      this.toast.success('Cookbook deleted.');
      this.router.navigate(['/cookbooks']);
    });
  }

  /** Exécute une action en gérant l'état "en cours" et les erreurs de manière uniforme. */
  private run<T>(action: Action, request: Observable<T>, onSuccess: (result: T) => void): void {
    if (this.pending()) return;
    this.pending.set(action);
    this.actionError.set(null);
    request
      .pipe(finalize(() => this.pending.set(null)), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: onSuccess,
        error: (err) => this.actionError.set(extractErrorMessage(err))
      });
  }
}
