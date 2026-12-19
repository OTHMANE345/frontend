import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import {
  CURRENCY_OPTIONS,
  CUISINE_OPTIONS,
  CookBookDetail,
  Cuisine,
  Currency,
  DIFFICULTY_OPTIONS,
  Difficulty
} from '../../models/cookbook.model';
import { CookBookService } from '../../services/cookbook.service';
import { AuthService } from '../../../auth/services/auth.service';
import { HasPendingChanges } from '../../../../core/guards/pending-changes.guard';
import { applyServerErrors, extractErrorMessage } from '../../../../core/utils/http-error.util';
import { PublishStepperComponent } from '../../components/publish-stepper/publish-stepper.component';
import { FileDropZoneComponent } from '../../../../shared/ui/file-drop-zone/file-drop-zone.component';
import { ChipInputComponent } from '../../../../shared/ui/chip-input/chip-input.component';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { ToastService } from '../../../../shared/ui/toast/toast.service';
import { FileSizePipe } from '../../../../shared/pipes/file-size.pipe';
import { CustomButtonComponent } from '../../../../shared/custom-components/custom-button/custom-button.component';
import { CustomAlertComponent } from '../../../../shared/custom-components/custom-alert/custom-alert.component';

type SaveIntent = 'draft' | 'continue';
type FieldName = 'title' | 'author' | 'description' | 'cuisine' | 'price';

/** Étape 1 du parcours : fichier PDF, couverture et informations du cookbook. */
@Component({
  selector: 'app-cookbook-create',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PublishStepperComponent,
    FileDropZoneComponent,
    ChipInputComponent,
    IconComponent,
    FileSizePipe,
    CustomButtonComponent,
    CustomAlertComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './cookbook-create.component.html',
  styleUrls: ['../../styles/studio.css', './cookbook-create.component.css']
})
export class CookbookCreateComponent implements HasPendingChanges {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cookBookService = inject(CookBookService);
  private readonly toast = inject(ToastService);

  protected readonly cuisines = CUISINE_OPTIONS;
  protected readonly difficulties = DIFFICULTY_OPTIONS;
  protected readonly currencies = CURRENCY_OPTIONS;
  protected readonly maxPdfMb = 50;
  protected readonly maxImageMb = 5;
  protected readonly imageTypes = 'image/jpeg,image/png,image/webp';

  protected readonly form = this.fb.group({
    title: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(150)]),
    author: this.fb.nonNullable.control(inject(AuthService).currentUser()?.fullName ?? '', [
      Validators.required,
      Validators.maxLength(120)
    ]),
    description: this.fb.nonNullable.control('', [Validators.maxLength(2000)]),
    cuisine: this.fb.control<Cuisine | null>(null, [Validators.required]),
    price: this.fb.control<number | null>(null, [Validators.required, Validators.min(0), Validators.max(99_999_999)]),
    currency: this.fb.nonNullable.control<Currency>('USD'),
    difficulty: this.fb.nonNullable.control<Difficulty>('ENTHUSIAST'),
    tags: this.fb.nonNullable.control<string[]>([]),
    drmProtected: this.fb.nonNullable.control(false)
  });

  protected readonly pdf = signal<File | null>(null);
  protected readonly pdfMissing = signal(false);
  protected readonly cover = signal<File | null>(null);
  protected readonly coverPreview = signal<string | null>(null);

  protected readonly saving = signal<SaveIntent | null>(null);
  protected readonly progress = signal(0);
  protected readonly errorMessage = signal<string | null>(null);
  private saved = false;

  constructor() {
    this.destroyRef.onDestroy(() => this.revokePreview());
  }

  hasPendingChanges(): boolean {
    return !this.saved && (this.form.dirty || !!this.pdf() || !!this.cover());
  }

  // ---------- Fichiers ----------

  onPdfSelected(file: File): void {
    this.pdf.set(file);
    this.pdfMissing.set(false);
  }

  removePdf(): void {
    this.pdf.set(null);
  }

  onCoverSelected(file: File): void {
    this.revokePreview();
    this.cover.set(file);
    this.coverPreview.set(URL.createObjectURL(file));
  }

  removeCover(): void {
    this.revokePreview();
    this.cover.set(null);
  }

  // ---------- Validation ----------

  /** Message d'erreur d'un champ, affiché uniquement après interaction. */
  protected errorFor(name: FieldName): string | null {
    const control = this.form.controls[name];
    if (!control.touched || !control.errors) return null;
    const e = control.errors;
    if (e['server']) return e['server'];
    if (e['required']) return 'This field is required.';
    if (e['maxlength']) return `Maximum ${e['maxlength'].requiredLength} characters.`;
    if (e['min']) return 'The price cannot be negative.';
    if (e['max']) return 'The price is too high.';
    return 'Invalid value.';
  }

  // ---------- Enregistrement ----------

  save(intent: SaveIntent): void {
    this.errorMessage.set(null);
    this.pdfMissing.set(!this.pdf());
    if (this.form.invalid || !this.pdf()) {
      this.form.markAllAsTouched();
      this.focusFirstInvalid();
      return;
    }

    const value = this.form.getRawValue();
    this.saving.set(intent);
    this.progress.set(0);

    this.cookBookService
      .create(
        {
          title: value.title.trim(),
          author: value.author.trim(),
          description: value.description.trim() || null,
          cuisine: value.cuisine!,
          difficulty: value.difficulty,
          price: value.price!,
          currency: value.currency,
          tags: value.tags,
          drmProtected: value.drmProtected
        },
        this.pdf()!,
        this.cover()
      )
      .pipe(
        finalize(() => this.saving.set(null)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (event) =>
          event.type === 'progress' ? this.progress.set(event.percent) : this.onCreated(event.result, intent),
        error: (err) => {
          applyServerErrors(this.form, err);
          this.errorMessage.set(extractErrorMessage(err, 'Unable to save your cookbook.'));
        }
      });
  }

  private onCreated(book: CookBookDetail, intent: SaveIntent): void {
    this.saved = true;
    if (intent === 'continue') {
      this.toast.success('Cookbook saved. Now add your cooking steps.');
      this.router.navigate(['/cookbooks', book.id, 'steps']);
    } else {
      this.toast.success('Draft saved.');
      this.router.navigate(['/cookbooks', book.id]);
    }
  }

  private focusFirstInvalid(): void {
    // Après le rendu des messages d'erreur
    setTimeout(() => {
      const el = this.host.nativeElement.querySelector<HTMLElement>('.invalid, [aria-invalid="true"]');
      el?.focus();
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }

  private revokePreview(): void {
    const url = this.coverPreview();
    if (url) URL.revokeObjectURL(url);
    this.coverPreview.set(null);
  }
}
