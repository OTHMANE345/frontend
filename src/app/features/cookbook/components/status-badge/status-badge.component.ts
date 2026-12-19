import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CookBookStatus } from '../../models/cookbook.model';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [class.published]="status() === 'PUBLISHED'">{{ status() === 'PUBLISHED' ? 'Published' : 'Draft' }}</span>`,
  styles: `
    .badge {
      display: inline-flex; align-items: center; gap: 0.35rem;
      padding: 0.2rem 0.6rem; font-family: var(--hk-font-sans); font-size: 0.65rem; font-weight: 700;
      letter-spacing: 0.08em; text-transform: uppercase;
      color: #8a5a00; background: #fbefd5; border-radius: 999px;
    }
    .badge::before { content: ''; width: 0.4rem; height: 0.4rem; border-radius: 50%; background: currentColor; }
    .published { color: var(--hk-success); background: #e2f0e4; }
  `
})
export class StatusBadgeComponent {
  readonly status = input.required<CookBookStatus>();
}
