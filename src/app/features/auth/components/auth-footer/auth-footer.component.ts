import { Component } from '@angular/core';

@Component({
  selector: 'app-auth-footer',
  standalone: true,
  template: `
    <footer class="footer">
      <div class="brand-block">
        <span class="brand">Heirloom Kitchen</span>
        <small>© {{ year }} Heirloom Kitchen. Preserving culinary wisdom through digital precision.</small>
      </div>
      <nav class="links" aria-label="Footer">
        @for (link of links; track link) {
          <a href="#" (click)="$event.preventDefault()">{{ link }}</a>
        }
      </nav>
    </footer>
  `,
  styles: `
    :host { display: block; }
    .footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 1.5rem clamp(1rem, 4vw, 2.5rem);
      background: var(--hk-surface-muted);
      border-top: 1px solid var(--hk-border);
    }
    .brand-block { display: flex; flex-direction: column; gap: 0.25rem; }
    .brand { font-family: var(--hk-font-serif); font-weight: 700; color: var(--hk-text); }
    small { font-family: var(--hk-font-sans); font-size: 0.7rem; color: var(--hk-text-muted); }
    .links { display: flex; flex-wrap: wrap; gap: 1.25rem; }
    .links a {
      font-family: var(--hk-font-sans);
      font-size: 0.72rem;
      color: var(--hk-text-muted);
      text-decoration: none;
    }
    .links a:hover { color: var(--hk-primary); }
  `
})
export class AuthFooterComponent {
  readonly year = new Date().getFullYear();
  readonly links = ['About', 'Privacy', 'Terms', 'Support', 'Contact'];
}
