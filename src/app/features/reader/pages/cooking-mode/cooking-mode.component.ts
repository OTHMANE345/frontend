import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, catchError, switchMap, tap } from 'rxjs';
import { CookBookDetail, CUISINE_OPTIONS, DIFFICULTY_OPTIONS, labelOf } from '../../../cookbook/models/cookbook.model';
import { CatalogService } from '../../services/catalog.service';
import { CookingProgressService } from '../../services/cooking-progress.service';
import { CookingTimer, CookingTimerService } from '../../services/cooking-timer.service';
import { CookingProgress, EMPTY_PROGRESS } from '../../models/cooking-progress.model';
import { StarRatingComponent } from '../../components/star-rating/star-rating.component';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { SecureSrcDirective } from '../../../../shared/directives/secure-src.directive';
import { DurationPipe } from '../../../../shared/pipes/duration.pipe';
import { extractErrorMessage } from '../../../../core/utils/http-error.util';

type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; book: CookBookDetail };

/** API Screen Wake Lock (pas encore typée partout). */
interface WakeLockSentinelLike { release(): Promise<void>; }
type NavigatorWithWakeLock = Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> } };

const TIMER_RING_LENGTH = 2 * Math.PI * 54; // circonférence du cercle SVG (r = 54)

/**
 * Cooking Mode : le lecteur suit la recette étape par étape.
 *  - progression sauvegardée (reprise à la même étape)
 *  - ingrédients à cocher, minuteur par étape (continue en arrière-plan)
 *  - navigation clavier (← →) et écran maintenu allumé (Wake Lock)
 */
@Component({
  selector: 'app-cooking-mode',
  standalone: true,
  imports: [RouterLink, StarRatingComponent, IconComponent, SecureSrcDirective, DurationPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cooking-mode.component.html',
  styleUrls: ['../../styles/kitchen.css', './cooking-mode.component.css'],
  host: { '(document:keydown)': 'onKeydown($event)' }
})
export class CookingModeComponent {
  private readonly router = inject(Router);
  private readonly catalogService = inject(CatalogService);
  private readonly progressService = inject(CookingProgressService);
  protected readonly timers = inject(CookingTimerService);

  /** Paramètre de route :id */
  readonly id = input.required<string>();

  private readonly stepHeading = viewChild<ElementRef<HTMLElement>>('stepHeading');

  protected readonly state = signal<LoadState>({ status: 'loading' });
  protected readonly progress = signal<CookingProgress>({ ...EMPTY_PROGRESS });
  protected readonly imageFailed = signal(false);
  protected readonly ringLength = TIMER_RING_LENGTH;

  // ---------- État dérivé ----------
  protected readonly book = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.book : null;
  });
  protected readonly loadError = computed(() => {
    const s = this.state();
    return s.status === 'error' ? s.message : null;
  });
  protected readonly steps = computed(() => this.book()?.steps ?? []);
  protected readonly index = computed(() => this.progress().currentIndex);
  protected readonly isIntro = computed(() => this.index() < 0);
  protected readonly step = computed(() => this.steps()[this.index()] ?? null);
  protected readonly isLast = computed(() => this.index() === this.steps().length - 1);
  protected readonly completed = computed(() => new Set(this.progress().completedStepIds));
  protected readonly percent = computed(() =>
    this.steps().length ? Math.round((this.completed().size / this.steps().length) * 100) : 0
  );
  protected readonly hasProgress = computed(() => this.progress().currentIndex >= 0 || this.completed().size > 0);
  protected readonly checked = computed(() => new Set(this.progress().checkedIngredients[this.step()?.id ?? ''] ?? []));
  protected readonly totalMinutes = computed(() => this.steps().reduce((sum, s) => sum + (s.timerMinutes ?? 0), 0));
  protected readonly allIngredients = computed(() => [...new Set(this.steps().flatMap((s) => s.ingredients))]);
  protected readonly cuisineLabel = computed(() => labelOf(CUISINE_OPTIONS, this.book()?.cuisine));
  protected readonly difficultyLabel = computed(() => labelOf(DIFFICULTY_OPTIONS, this.book()?.difficulty));
  protected readonly exitLink = computed(() => (this.book()?.mine ? ['/cookbooks', this.id()] : ['/books', this.id()]));

  protected readonly timer = computed(() => {
    const step = this.step();
    return step?.timerMinutes ? this.timers.get(step.id) ?? null : null;
  });
  /** Minuteurs d'autres étapes encore actifs (affichés dans la colonne latérale). */
  protected readonly otherTimers = computed(() =>
    this.timers.timers().filter((t) => t.id !== this.step()?.id && (t.status === 'running' || t.status === 'done'))
  );

  constructor() {
    toObservable(this.id)
      .pipe(
        tap(() => this.state.set({ status: 'loading' })),
        switchMap((id) =>
          this.catalogService.getById(id).pipe(
            catchError((err) => {
              this.state.set({ status: 'error', message: extractErrorMessage(err, 'Unable to open this recipe.') });
              return EMPTY;
            })
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe((book) => {
        this.progress.set(this.sanitizeProgress(this.progressService.load(book.id), book));
        this.state.set({ status: 'ready', book });
      });

    // Sauvegarde automatique à chaque changement de progression.
    effect(() => {
      const progress = this.progress();
      const book = untracked(this.book);
      if (book) this.progressService.save(book.id, progress);
    });

    // Prépare le minuteur de l'étape courante (sans le démarrer).
    effect(
      () => {
        const step = this.step();
        if (step?.timerMinutes) this.timers.ensure(step.id, `Step ${this.index() + 1}`, step.timerMinutes);
      },
      { allowSignalWrites: true }
    );

    this.keepScreenAwake();
  }

  // ---------- Navigation ----------

  goTo(index: number): void {
    const max = this.steps().length - 1;
    const target = Math.max(-1, Math.min(index, max));
    if (target === this.index()) return;
    this.progress.update((p) => ({ ...p, currentIndex: target }));
    this.imageFailed.set(false);
    window.scrollTo({ top: 0 });
    // Accessibilité : le focus suit le changement d'étape (annoncé par les lecteurs d'écran).
    setTimeout(() => this.stepHeading()?.nativeElement.focus());
  }

  start(): void {
    this.goTo(this.hasProgress() ? Math.max(0, this.progress().currentIndex) : 0);
  }

  restart(): void {
    this.timers.clearAll();
    this.progress.set({ ...EMPTY_PROGRESS });
    this.goTo(0);
  }

  /** Marque l'étape courante comme terminée puis passe à la suivante (ou à l'écran de fin). */
  completeAndNext(): void {
    const step = this.step();
    if (!step) return;
    this.progress.update((p) => ({
      ...p,
      completedStepIds: p.completedStepIds.includes(step.id) ? p.completedStepIds : [...p.completedStepIds, step.id]
    }));
    if (this.isLast()) {
      this.finish();
    } else {
      this.goTo(this.index() + 1);
    }
  }

  finish(): void {
    this.timers.clearAll();
    this.router.navigate(['/cook', this.id(), 'done']);
  }

  onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (this.isIntro() || target.closest('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowRight') this.goTo(this.index() + 1);
    if (event.key === 'ArrowLeft') this.goTo(this.index() - 1);
  }

  // ---------- Ingrédients ----------

  toggleIngredient(ingredient: string): void {
    const step = this.step();
    if (!step) return;
    this.progress.update((p) => {
      const current = new Set(p.checkedIngredients[step.id] ?? []);
      current.has(ingredient) ? current.delete(ingredient) : current.add(ingredient);
      return { ...p, checkedIngredients: { ...p.checkedIngredients, [step.id]: [...current] } };
    });
  }

  // ---------- Minuteur ----------

  protected format(ms: number): string {
    const total = Math.ceil(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
  }

  /** Décalage du trait du cercle : plein au départ, vide à la fin. */
  protected ringOffset(timer: CookingTimer): number {
    const ratio = timer.durationMs ? this.timers.remaining(timer) / timer.durationMs : 0;
    return TIMER_RING_LENGTH * (1 - Math.min(1, ratio));
  }

  protected stepImageUrl(stepId: string): string {
    return this.catalogService.stepImageUrl(this.id(), stepId);
  }

  protected coverUrl(): string | null {
    return this.book()?.hasCover ? this.catalogService.coverUrl(this.id()) : null;
  }

  // ------------------------------------------------------------------

  /** Ignore une progression devenue incohérente (étapes supprimées / réordonnées par le chef). */
  private sanitizeProgress(progress: CookingProgress, book: CookBookDetail): CookingProgress {
    const ids = new Set(book.steps.map((s) => s.id));
    return {
      ...progress,
      currentIndex: Math.min(progress.currentIndex, book.steps.length - 1),
      completedStepIds: progress.completedStepIds.filter((id) => ids.has(id)),
      checkedIngredients: Object.fromEntries(Object.entries(progress.checkedIngredients).filter(([id]) => ids.has(id)))
    };
  }

  /** Empêche l'écran de se mettre en veille pendant qu'on cuisine (si le navigateur le permet). */
  private keepScreenAwake(): void {
    const nav = navigator as NavigatorWithWakeLock;
    if (!nav.wakeLock) return;
    let sentinel: WakeLockSentinelLike | null = null;
    const request = () =>
      nav.wakeLock!.request('screen').then((s) => (sentinel = s)).catch(() => (sentinel = null));
    // Le verrou est perdu quand l'onglet passe en arrière-plan : on le redemande au retour.
    const onVisibility = () => document.visibilityState === 'visible' && request();

    request();
    document.addEventListener('visibilitychange', onVisibility);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('visibilitychange', onVisibility);
      sentinel?.release().catch(() => undefined);
    });
  }
}
