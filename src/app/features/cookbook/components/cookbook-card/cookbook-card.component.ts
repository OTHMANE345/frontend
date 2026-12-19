import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CUISINE_OPTIONS, CookBookSummary, labelOf } from '../../models/cookbook.model';
import { SecureSrcDirective } from '../../../../shared/directives/secure-src.directive';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';

@Component({
  selector: 'app-cookbook-card',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, SecureSrcDirective, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="card" [routerLink]="link()">
      <div class="cover">
        @if (coverUrl() && !coverFailed()) {
          <img [appSecureSrc]="coverUrl()" [alt]="'Cover of ' + book().title" (loadFailed)="coverFailed.set(true)" />
        } @else {
          <span class="placeholder" aria-hidden="true">{{ book().title.charAt(0) }}</span>
        }
        @if (showStatus()) {
          <app-status-badge class="status" [status]="book().status" />
        }
      </div>
      <div class="body">
        <h3 class="title">{{ book().title }}</h3>
        <p class="author">By {{ book().author }}</p>
        @if (book().ratingCount) {
          <p class="rating" [attr.aria-label]="book().ratingAverage + ' out of 5 from ' + book().ratingCount + ' reviews'">
            <span aria-hidden="true">★</span> {{ book().ratingAverage }} <span class="muted">({{ book().ratingCount }})</span>
          </p>
        }
        <div class="meta">
          <span>{{ cuisineLabel() }} · {{ book().stepCount }} {{ book().stepCount === 1 ? 'step' : 'steps' }}</span>
          <strong>{{ book().price | currency: book().currency }}</strong>
        </div>
      </div>
    </a>
  `,
  styles: `
    :host { display: block; }
    .card {
      display: flex; flex-direction: column; height: 100%;
      overflow: hidden; text-decoration: none; color: var(--hk-text);
      background: var(--hk-surface); border: 1px solid var(--hk-border); border-radius: var(--hk-radius-lg);
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .card:hover { transform: translateY(-3px); box-shadow: var(--hk-shadow); }
    .card:focus-visible { outline: 2px solid var(--hk-primary); outline-offset: 2px; }
    .cover { position: relative; aspect-ratio: 3 / 4; overflow: hidden; background: linear-gradient(160deg, #e9ddd0, #d7c4b1); }
    .cover img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s ease; }
    .card:hover .cover img { transform: scale(1.05); }
    .placeholder {
      display: grid; place-items: center; height: 100%;
      font-family: var(--hk-font-serif); font-size: 3.5rem; font-weight: 700; color: rgba(110, 42, 26, 0.35);
    }
    .status { position: absolute; top: 0.6rem; left: 0.6rem; }
    .body { display: flex; flex-direction: column; gap: 0.2rem; flex: 1; padding: 0.85rem 0.9rem 1rem; }
    .title {
      font-family: var(--hk-font-serif); font-size: 1rem; font-weight: 700; line-height: 1.25; color: var(--hk-heading);
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .author { font-size: 0.75rem; color: var(--hk-text-muted); }
    .rating { font-size: 0.75rem; font-weight: 600; color: var(--hk-text); }
    .rating span:first-child { color: #e0a43a; }
    .rating .muted { font-weight: 400; color: var(--hk-text-muted); }
    .meta { display: flex; justify-content: space-between; gap: 0.5rem; margin-top: auto; padding-top: 0.6rem; font-size: 0.72rem; color: var(--hk-text-muted); }
    .meta strong { color: var(--hk-primary); }
    @media (prefers-reduced-motion: reduce) { .card { transition: none; } .card:hover { transform: none; } }
  `
})
/** Carte de cookbook, utilisée par le studio (chef) et par le catalogue (lecteur). */
export class CookbookCardComponent {
  readonly book = input.required<CookBookSummary>();
  /** Destination du clic (routerLink). */
  readonly link = input.required<string | unknown[]>();
  /** URL (protégée) de la couverture ; null = pas de couverture. */
  readonly coverUrl = input<string | null>(null);
  readonly showStatus = input(true);

  protected readonly coverFailed = signal(false);
  protected readonly cuisineLabel = computed(() => labelOf(CUISINE_OPTIONS, this.book().cuisine));
}
