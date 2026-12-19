import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { EMPTY, Observable, catchError, defaultIfEmpty, finalize, forkJoin, map, of, startWith, switchMap, tap } from 'rxjs';
import { CookBookDetail, Step } from '../../models/cookbook.model';
import { CookBookService } from '../../services/cookbook.service';
import { HasPendingChanges } from '../../../../core/guards/pending-changes.guard';
import { extractErrorMessage } from '../../../../core/utils/http-error.util';
import { PublishStepperComponent } from '../../components/publish-stepper/publish-stepper.component';
import { FileDropZoneComponent } from '../../../../shared/ui/file-drop-zone/file-drop-zone.component';
import { ChipInputComponent } from '../../../../shared/ui/chip-input/chip-input.component';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { ToastService } from '../../../../shared/ui/toast/toast.service';
import { SecureSrcDirective } from '../../../../shared/directives/secure-src.directive';
import { DurationPipe } from '../../../../shared/pipes/duration.pipe';
import { CustomButtonComponent } from '../../../../shared/custom-components/custom-button/custom-button.component';
import { CustomAlertComponent } from '../../../../shared/custom-components/custom-alert/custom-alert.component';

/** État local de l'image d'une étape (l'upload se fait APRÈS l'enregistrement des étapes). */
interface StepMedia {
  /** Une image est déjà enregistrée côté serveur. */
  hasExisting: boolean;
  /** Nouvelle image choisie, pas encore envoyée. */
  pendingFile: File | null;
  /** URL blob locale pour prévisualiser pendingFile. */
  preview: string | null;
  /** L'utilisateur a retiré l'image existante. */
  remove: boolean;
  /** Incrémenté après chaque upload pour invalider le cache de l'image. */
  version: number;
}

type StepForm = FormGroup<{
  id: FormControl<string | null>;
  instruction: FormControl<string>;
  timerMinutes: FormControl<number | null>;
  ingredients: FormControl<string[]>;
  media: FormControl<StepMedia>;
}>;

type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; book: CookBookDetail };

/** Étape 2 du parcours : instructions de préparation (ordre, ingrédients, minuteur, photo). */
@Component({
  selector: 'app-cookbook-steps',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    DatePipe,
    PublishStepperComponent,
    FileDropZoneComponent,
    ChipInputComponent,
    IconComponent,
    SecureSrcDirective,
    DurationPipe,
    CustomButtonComponent,
    CustomAlertComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cookbook-steps.component.html',
  styleUrls: ['../../styles/studio.css', './cookbook-steps.component.css']
})
export class CookbookStepsComponent implements HasPendingChanges {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cookBookService = inject(CookBookService);
  private readonly toast = inject(ToastService);

  /** Paramètre de route :id (injecté grâce à withComponentInputBinding). */
  readonly id = input.required<string>();

  protected readonly maxImageMb = 5;
  protected readonly imageTypes = 'image/jpeg,image/png,image/webp';
  protected readonly maxSteps = 100;

  protected readonly steps: FormArray<StepForm> = this.fb.array<StepForm>([]);
  protected readonly form = this.fb.group({ steps: this.steps });

  protected readonly state = signal<LoadState>({ status: 'loading' });
  protected readonly saving = signal<'draft' | 'publish' | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly lastSavedAt = signal<Date | null>(null);

  /** Valeur courante du formulaire sous forme de signal (pour les calculs dérivés). */
  private readonly stepsValue = toSignal(this.steps.valueChanges.pipe(startWith(null), map(() => this.steps.getRawValue())), {
    initialValue: []
  });
  protected readonly totalMinutes = computed(() =>
    this.stepsValue().reduce((sum, s) => sum + (Number(s.timerMinutes) || 0), 0)
  );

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
      .subscribe((book) => {
        this.resetForm(book.steps);
        if (!book.steps.length) this.addStep();
        this.steps.markAsPristine();
        this.state.set({ status: 'ready', book });
      });

    this.destroyRef.onDestroy(() => this.steps.controls.forEach((c) => this.revokePreview(c.controls.media.value)));
  }

  hasPendingChanges(): boolean {
    return this.steps.dirty;
  }

  // ---------- Gestion de la liste ----------

  addStep(): void {
    if (this.steps.length >= this.maxSteps) return;
    this.steps.push(this.createStepForm());
    this.steps.markAsDirty();
    // Focus sur la nouvelle instruction (accessibilité clavier)
    const index = this.steps.length - 1;
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(`#instruction-${index}`)?.focus());
  }

  removeStep(index: number): void {
    const step = this.steps.at(index);
    const hasContent = step.controls.instruction.value.trim() || step.controls.media.value.hasExisting;
    if (hasContent && !confirm(`Remove step ${index + 1}?`)) return;
    this.revokePreview(step.controls.media.value);
    this.steps.removeAt(index);
    this.steps.markAsDirty();
  }

  moveStep(index: number, direction: -1 | 1): void {
    const target = index + direction;
    if (target < 0 || target >= this.steps.length) return;
    const step = this.steps.at(index);
    this.steps.removeAt(index, { emitEvent: false });
    this.steps.insert(target, step);
    this.steps.markAsDirty();
  }

  // ---------- Image d'une étape ----------

  onImageSelected(index: number, file: File): void {
    const control = this.steps.at(index).controls.media;
    this.revokePreview(control.value);
    this.updateMedia(control, { pendingFile: file, preview: URL.createObjectURL(file), remove: false });
  }

  removeImage(index: number): void {
    const control = this.steps.at(index).controls.media;
    this.revokePreview(control.value);
    this.updateMedia(control, { pendingFile: null, preview: null, remove: control.value.hasExisting });
  }

  protected existingImageUrl(step: StepForm): string | null {
    const { id, media } = step.getRawValue();
    const book = this.book();
    return book && id ? this.cookBookService.stepImageUrl(book.id, id, media.version) : null;
  }

  protected readonly book = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.book : null;
  });
  protected readonly loadError = computed(() => {
    const s = this.state();
    return s.status === 'error' ? s.message : null;
  });

  // ---------- Enregistrement ----------

  save(mode: 'draft' | 'publish'): void {
    const book = this.book();
    if (!book || this.saving()) return;
    this.errorMessage.set(null);

    if (mode === 'publish' && this.steps.length === 0) {
      this.errorMessage.set('Add at least one step before publishing.');
      return;
    }
    if (this.steps.invalid) {
      this.steps.markAllAsTouched();
      setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('.control.invalid')?.focus());
      return;
    }

    this.saving.set(mode);
    this.cookBookService
      .replaceSteps(book.id, this.steps.getRawValue().map(({ id, instruction, timerMinutes, ingredients }) => ({
        id,
        instruction: instruction.trim(),
        timerMinutes: timerMinutes ?? null,
        ingredients
      })))
      .pipe(
        // Les ids sont appliqués IMMÉDIATEMENT : un nouvel essai ne recréera pas les étapes en double.
        tap((saved) => this.applySavedIds(saved)),
        switchMap((saved) => this.syncImages(book.id, saved)),
        switchMap(() => (mode === 'publish' ? this.cookBookService.publish(book.id).pipe(map(() => true)) : of(false))),
        finalize(() => this.saving.set(null)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (published) => {
          this.steps.markAsPristine();
          this.lastSavedAt.set(new Date());
          if (published) {
            this.toast.success('Your cookbook is published!');
            this.router.navigate(['/cookbooks', book.id]);
          } else {
            this.toast.success('Steps saved.');
          }
        },
        error: (err) => this.errorMessage.set(extractErrorMessage(err, 'Unable to save your steps.'))
      });
  }

  /** Envoie les nouvelles images et supprime celles retirées (en parallèle). */
  private syncImages(bookId: string, saved: Step[]): Observable<unknown> {
    const operations = this.steps.controls.flatMap((form, index) => {
      const media = form.controls.media;
      const stepId = saved[index].id;
      if (media.value.pendingFile) {
        return [this.cookBookService.uploadStepImage(bookId, stepId, media.value.pendingFile).pipe(
          tap(() => {
            this.revokePreview(media.value);
            this.updateMedia(media, { hasExisting: true, pendingFile: null, preview: null, remove: false, version: media.value.version + 1 }, false);
          })
        )];
      }
      if (media.value.remove && media.value.hasExisting) {
        return [this.cookBookService.deleteStepImage(bookId, stepId).pipe(
          tap(() => this.updateMedia(media, { hasExisting: false, remove: false }, false))
        )];
      }
      return [];
    });
    return forkJoin(operations).pipe(defaultIfEmpty([]));
  }

  private applySavedIds(saved: Step[]): void {
    saved.forEach((step, index) => this.steps.at(index)?.controls.id.setValue(step.id, { emitEvent: false }));
  }

  private resetForm(steps: Step[]): void {
    this.steps.controls.forEach((c) => this.revokePreview(c.controls.media.value));
    this.steps.clear({ emitEvent: false });
    steps.forEach((step) => this.steps.push(this.createStepForm(step), { emitEvent: false }));
    this.steps.updateValueAndValidity();
  }

  private createStepForm(step?: Step): StepForm {
    return this.fb.group({
      id: this.fb.control<string | null>(step?.id ?? null),
      instruction: this.fb.nonNullable.control(step?.instruction ?? '', [Validators.required, Validators.maxLength(4000)]),
      timerMinutes: this.fb.control<number | null>(step?.timerMinutes ?? null, [Validators.min(0), Validators.max(1440)]),
      ingredients: this.fb.nonNullable.control<string[]>(step?.ingredients ?? []),
      media: this.fb.nonNullable.control<StepMedia>({
        hasExisting: !!step?.hasImage,
        pendingFile: null,
        preview: null,
        remove: false,
        version: Date.now()
      })
    });
  }

  private updateMedia(control: FormControl<StepMedia>, patch: Partial<StepMedia>, markDirty = true): void {
    control.setValue({ ...control.value, ...patch });
    if (markDirty) control.markAsDirty();
  }

  private revokePreview(media: StepMedia): void {
    if (media.preview) URL.revokeObjectURL(media.preview);
  }
}
