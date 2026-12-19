import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Indicateur de progression du parcours de publication (1. Fichier & détails, 2. Étapes, 3. Publication). */
@Component({
  selector: 'app-publish-stepper',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="stepper" aria-label="Publishing progress">
      @for (label of labels; track label; let i = $index) {
        <li [class.done]="i + 1 < current()" [class.active]="i + 1 === current()"
            [attr.aria-current]="i + 1 === current() ? 'step' : null">
          <span class="dot">{{ i + 1 }}</span>
          <span class="label">{{ label }}</span>
        </li>
      }
    </ol>
  `,
  styles: `
    .stepper { display: flex; gap: 0.5rem; list-style: none; padding: 0; }
    li {
      flex: 1; display: flex; align-items: center; gap: 0.55rem;
      padding-top: 0.6rem; border-top: 3px solid var(--hk-border);
      font-size: 0.66rem; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase;
      color: var(--hk-text-muted);
    }
    li.active, li.done { border-top-color: var(--hk-primary); color: var(--hk-heading); }
    .dot {
      display: grid; place-items: center; width: 1.4rem; height: 1.4rem; flex-shrink: 0;
      font-size: 0.68rem; letter-spacing: 0; border-radius: 50%;
      background: var(--hk-surface-muted); color: var(--hk-text-muted);
    }
    li.active .dot, li.done .dot { background: var(--hk-primary); color: #fff; }
    @media (max-width: 640px) { li:not(.active) .label { display: none; } }
  `
})
export class PublishStepperComponent {
  readonly current = input.required<1 | 2 | 3>();
  protected readonly labels = ['Upload & details', 'Cooking steps', 'Review & publish'];
}
