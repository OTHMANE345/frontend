import { ChangeDetectionStrategy, Component, computed, forwardRef, input, signal } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

let nextId = 0;

/**
 * Notation par étoiles.
 *  - mode lecture  : <app-star-rating [value]="4.3" [readonly]="true" />
 *  - mode saisie   : <app-star-rating formControlName="rating" />  (groupe de boutons radio, navigable au clavier)
 */
@Component({
  selector: 'app-star-rating',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => StarRatingComponent), multi: true }],
  template: `
    @if (readonly()) {
      <span class="stars readonly" role="img" [attr.aria-label]="displayValue() + ' out of 5 stars'">
        @for (star of stars; track star) {
          <span class="star" [style.--fill.%]="fillPercent(star)">★</span>
        }
      </span>
    } @else {
      <div class="stars" role="radiogroup" [attr.aria-label]="label()" (mouseleave)="hover.set(0)">
        @for (star of stars; track star) {
          <label class="star-input" [class.on]="star <= (hover() || current())" (mouseenter)="hover.set(star)">
            <input type="radio" [name]="name" [value]="star" [checked]="star === current()" [disabled]="disabled()"
                   (change)="select(star)" (blur)="onTouched()" />
            <span aria-hidden="true">★</span>
            <span class="sr-only">{{ star }} {{ star === 1 ? 'star' : 'stars' }}</span>
          </label>
        }
      </div>
    }
  `,
  styles: `
    :host { display: inline-flex; }
    .stars { display: inline-flex; gap: 0.15rem; font-size: var(--star-size, 1.6rem); line-height: 1; }
    .readonly { font-size: var(--star-size, 0.95rem); }
    .star {
      position: relative; color: var(--star-empty, #d9cdbf);
    }
    .star::after {
      content: '★'; position: absolute; inset: 0; overflow: hidden;
      width: var(--fill, 0%); color: var(--star-color, #e0a43a);
    }
    .star-input { position: relative; color: var(--star-empty, #d9cdbf); cursor: pointer; transition: color 0.15s, transform 0.15s; }
    .star-input.on { color: var(--star-color, #e0a43a); }
    .star-input:hover { transform: scale(1.12); }
    .star-input input { position: absolute; opacity: 0; width: 0; height: 0; }
    .star-input:has(input:focus-visible) { outline: 2px solid var(--star-color, #e0a43a); outline-offset: 2px; border-radius: 4px; }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
    @media (prefers-reduced-motion: reduce) { .star-input { transition: none; } .star-input:hover { transform: none; } }
  `
})
export class StarRatingComponent implements ControlValueAccessor {
  readonly value = input<number | null>(null);
  readonly readonly = input(false);
  readonly label = input('Rating');

  protected readonly stars = [1, 2, 3, 4, 5];
  protected readonly name = `star-rating-${nextId++}`;
  protected readonly current = signal(0);
  protected readonly hover = signal(0);
  protected readonly disabled = signal(false);
  protected readonly displayValue = computed(() => this.value() ?? 0);

  private onChange: (value: number) => void = () => {};
  protected onTouched: () => void = () => {};

  protected fillPercent(star: number): number {
    return Math.max(0, Math.min(1, this.displayValue() - (star - 1))) * 100;
  }

  select(star: number): void {
    this.current.set(star);
    this.onChange(star);
  }

  writeValue(value: number | null): void { this.current.set(value ?? 0); }
  registerOnChange(fn: (value: number) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.disabled.set(isDisabled); }
}
