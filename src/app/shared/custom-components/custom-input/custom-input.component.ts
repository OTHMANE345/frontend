import { Component, Input, forwardRef } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

let nextId = 0;

/**
 * Champ de formulaire réutilisable (label + input + message d'erreur).
 * Implémente ControlValueAccessor => s'utilise directement avec formControlName :
 *
 *   <app-custom-input label="Email address" type="email" formControlName="email"
 *                     [error]="emailError" />
 *
 * Un lien peut être affiché à droite du label avec l'attribut `labelAction` :
 *   <app-custom-input ...><a labelAction href="#">Forgot password?</a></app-custom-input>
 */
@Component({
  selector: 'app-custom-input',
  standalone: true,
  templateUrl: './custom-input.component.html',
  styleUrl: './custom-input.component.css',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CustomInputComponent), multi: true }
  ]
})
export class CustomInputComponent implements ControlValueAccessor {
  @Input() label = '';
  @Input() type: 'text' | 'email' | 'password' | 'tel' | 'number' = 'text';
  @Input() placeholder = '';
  @Input() autocomplete = 'off';
  @Input() inputId = `custom-input-${nextId++}`;
  @Input() maxlength: number | null = null;
  @Input() inputmode: string | null = null;
  /** Message d'erreur à afficher (null = pas d'erreur). */
  @Input() error: string | null = null;

  value = '';
  disabled = false;
  showPassword = false;

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  get currentType(): string {
    return this.type === 'password' && this.showPassword ? 'text' : this.type;
  }

  onInput(event: Event): void {
    this.value = (event.target as HTMLInputElement).value;
    this.onChange(this.value);
  }

  onBlur(): void {
    this.onTouched();
  }

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  // --- ControlValueAccessor ---
  writeValue(value: string | null): void {
    this.value = value ?? '';
  }
  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }
}
