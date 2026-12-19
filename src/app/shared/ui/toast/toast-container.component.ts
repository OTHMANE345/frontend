import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from './toast.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast" [class]="'toast toast-' + toast.type" [attr.role]="toast.type === 'error' ? 'alert' : 'status'">
          <app-icon [name]="toast.type === 'error' ? 'alert' : 'check'" />
          <span>{{ toast.message }}</span>
          <button type="button" class="close" aria-label="Dismiss" (click)="toastService.dismiss(toast.id)">
            <app-icon name="x" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .stack {
      position: fixed; right: 1.25rem; bottom: 1.25rem; z-index: 1000;
      display: flex; flex-direction: column; gap: 0.6rem; max-width: min(380px, calc(100vw - 2.5rem));
    }
    .toast {
      display: flex; align-items: center; gap: 0.65rem;
      padding: 0.8rem 0.9rem; border-radius: var(--hk-radius);
      font-family: var(--hk-font-sans); font-size: 0.85rem;
      background: var(--hk-text); color: #fff; box-shadow: var(--hk-shadow);
      animation: slide-in 0.2s ease-out;
    }
    .toast-success app-icon { color: #9be0a8; }
    .toast-error { background: var(--hk-danger); }
    .toast span { flex: 1; }
    .close { display: inline-flex; padding: 0.15rem; background: none; border: none; color: inherit; opacity: 0.7; cursor: pointer; }
    .close:hover { opacity: 1; }
    @keyframes slide-in { from { opacity: 0; transform: translateY(8px); } }
    @media (prefers-reduced-motion: reduce) { .toast { animation: none; } }
  `
})
export class ToastContainerComponent {
  protected readonly toastService = inject(ToastService);
}
