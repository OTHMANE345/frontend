import { ChangeDetectionStrategy, Component, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { IconComponent } from '../icon/icon.component';

let nextId = 0;

/**
 * Saisie de "chips" (tags, ingrédients...). Valeur = string[].
 * Entrée ou virgule pour ajouter, Backspace sur un champ vide pour retirer le dernier.
 */
@Component({
  selector: 'app-chip-input',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => ChipInputComponent), multi: true }],
  template: `
    <div class="box" [class.disabled]="disabled()" (click)="field.focus()">
      @for (chip of chips(); track chip) {
        <span class="chip">
          {{ chip }}
          <button type="button" [attr.aria-label]="'Remove ' + chip" [disabled]="disabled()" (click)="remove(chip); $event.stopPropagation()">
            <app-icon name="x" [strokeWidth]="2" />
          </button>
        </span>
      }
      <input
        #field
        [id]="inputId()"
        [hidden]="chips().length >= max()"
        [placeholder]="chips().length ? '' : placeholder()"
        [disabled]="disabled()"
        [attr.maxlength]="maxLength()"
        (keydown)="onKeydown($event, field)"
        (blur)="commit(field); onTouched()" />
    </div>
  `,
  styles: `
    :host { display: block; }
    .box {
      display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem;
      min-height: 2.6rem; padding: 0.4rem 0.6rem;
      background: var(--hk-surface-muted); border-bottom: 1.5px solid var(--hk-border);
      border-radius: var(--hk-radius) var(--hk-radius) 0 0; cursor: text;
    }
    .box:focus-within { border-bottom-color: var(--hk-primary); }
    .box.disabled { opacity: 0.6; }
    .chip {
      display: inline-flex; align-items: center; gap: 0.25rem;
      padding: 0.2rem 0.3rem 0.2rem 0.6rem; font-size: 0.75rem; font-weight: 500;
      color: var(--hk-heading); background: var(--hk-surface); border: 1px solid var(--hk-border); border-radius: 999px;
    }
    .chip button { display: inline-flex; padding: 0.1rem; font-size: 0.8rem; color: var(--hk-text-muted); background: none; border: none; border-radius: 50%; cursor: pointer; }
    .chip button:hover { color: var(--hk-danger); }
    input { flex: 1; min-width: 8rem; padding: 0.25rem; font-size: 0.85rem; background: transparent; border: none; outline: none; color: var(--hk-text); }
    input::placeholder { color: #b3a79c; }
  `
})
export class ChipInputComponent implements ControlValueAccessor {
  readonly placeholder = input('Type and press Enter');
  readonly max = input(20);
  readonly maxLength = input(40);
  readonly inputId = input(`chip-input-${nextId++}`);

  protected readonly chips = signal<string[]>([]);
  protected readonly disabled = signal(false);

  private onChange: (value: string[]) => void = () => {};
  protected onTouched: () => void = () => {};

  onKeydown(event: KeyboardEvent, field: HTMLInputElement): void {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.commit(field);
    } else if (event.key === 'Backspace' && !field.value && this.chips().length) {
      this.remove(this.chips()[this.chips().length - 1]);
    }
  }

  commit(field: HTMLInputElement): void {
    const value = field.value.trim();
    field.value = '';
    if (!value) return;
    const exists = this.chips().some((c) => c.toLowerCase() === value.toLowerCase());
    if (!exists && this.chips().length < this.max()) {
      this.update([...this.chips(), value]);
    }
  }

  remove(chip: string): void {
    this.update(this.chips().filter((c) => c !== chip));
  }

  private update(chips: string[]): void {
    this.chips.set(chips);
    this.onChange(chips);
  }

  // --- ControlValueAccessor ---
  writeValue(value: string[] | null): void { this.chips.set(value ?? []); }
  registerOnChange(fn: (value: string[]) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.disabled.set(isDisabled); }
}
