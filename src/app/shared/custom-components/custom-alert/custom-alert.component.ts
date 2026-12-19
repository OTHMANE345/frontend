import { Component, Input } from '@angular/core';

/**
 * Message d'information / d'erreur réutilisable.
 *   <app-custom-alert type="error" [message]="errorMessage" />
 * Rien n'est affiché si `message` est vide.
 */
@Component({
  selector: 'app-custom-alert',
  standalone: true,
  template: `
    @if (message) {
      <div class="alert" [class]="'alert alert-' + type" [attr.role]="type === 'error' ? 'alert' : 'status'">
        {{ message }}
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .alert {
      margin-bottom: 1.25rem;
      padding: 0.75rem 0.9rem;
      font-size: 0.85rem;
      line-height: 1.4;
      border-radius: var(--hk-radius, 0.5rem);
      border-left: 3px solid currentColor;
    }
    .alert-error   { color: var(--hk-danger, #b42318);  background: #fbe9e6; }
    .alert-success { color: var(--hk-success, #2f6b3a); background: #e7f2e8; }
    .alert-info    { color: var(--hk-heading, #6e2a1a); background: var(--hk-primary-soft, #f6e4dc); }
  `
})
export class CustomAlertComponent {
  @Input() message: string | null = null;
  @Input() type: 'error' | 'success' | 'info' = 'error';
}
