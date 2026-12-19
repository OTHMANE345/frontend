import { ChangeDetectionStrategy, Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { IconComponent, IconName } from '../icon/icon.component';

/**
 * Zone de dépôt de fichier (drag & drop + clic + clavier).
 * Valide le type et la taille côté client — le backend revalide toujours (signature binaire).
 */
@Component({
  selector: 'app-file-drop-zone',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="zone"
      [class.dragging]="dragging()"
      [class.compact]="compact()"
      [class.invalid]="!!error() || invalid()"
      role="button"
      tabindex="0"
      [attr.aria-label]="label() + '. ' + hint()"
      [attr.aria-disabled]="disabled()"
      (click)="open()"
      (keydown.enter)="open()"
      (keydown.space)="$event.preventDefault(); open()"
      (dragover)="onDragOver($event)"
      (dragleave)="dragging.set(false)"
      (drop)="onDrop($event)">
      <span class="badge"><app-icon [name]="icon()" /></span>
      <strong>{{ label() }}</strong>
      @if (!compact()) {
        <span class="hint">{{ hint() }}</span>
        <span class="browse">Browse files</span>
      }
      <input #fileInput type="file" hidden [accept]="accept()" (change)="onInputChange($event)" />
    </div>
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }
  `,
  styleUrl: './file-drop-zone.component.css'
})
export class FileDropZoneComponent {
  /** Types MIME acceptés, séparés par des virgules (ex : "image/png,image/jpeg"). */
  readonly accept = input.required<string>();
  readonly maxSizeMb = input.required<number>();
  readonly label = input('Drag & drop your file');
  readonly hint = input('');
  readonly icon = input<IconName>('upload');
  readonly compact = input(false);
  readonly disabled = input(false);
  /** Erreur externe (ex : champ requis non rempli). */
  readonly invalid = input(false);

  readonly fileSelected = output<File>();

  protected readonly dragging = signal(false);
  protected readonly error = signal<string | null>(null);
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  open(): void {
    if (!this.disabled()) this.fileInput().nativeElement.click();
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (!this.disabled()) this.dragging.set(true);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file && !this.disabled()) this.handle(file);
  }

  onInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.handle(file);
    input.value = ''; // permet de re-sélectionner le même fichier
  }

  private handle(file: File): void {
    const accepted = this.accept().split(',').map((t) => t.trim());
    if (!accepted.includes(file.type)) {
      this.error.set('This file type is not supported.');
      return;
    }
    if (file.size > this.maxSizeMb() * 1024 * 1024) {
      this.error.set(`The file must be smaller than ${this.maxSizeMb()} MB.`);
      return;
    }
    this.error.set(null);
    this.fileSelected.emit(file);
  }
}
