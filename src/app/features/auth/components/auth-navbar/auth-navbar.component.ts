import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-auth-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="navbar">
      <a routerLink="/" class="brand">Heirloom Kitchen</a>

      <nav class="links" aria-label="Main">
        <a href="#" (click)="$event.preventDefault()">Recipes</a>
        <a href="#" (click)="$event.preventDefault()">Features</a>
        <a href="#" (click)="$event.preventDefault()">Library</a>
      </nav>

      <div class="actions">
        <a routerLink="/login" routerLinkActive="active" class="login">Login</a>
        <a routerLink="/register" class="join">Join Now</a>
      </div>
    </header>
  `,
  styles: `
    :host { display: block; }
    .navbar {
      display: flex;
      align-items: center;
      gap: 2rem;
      padding: 0.9rem clamp(1rem, 4vw, 2.5rem);
      background: var(--hk-surface);
      border-bottom: 1px solid var(--hk-border);
    }
    .brand {
      font-family: var(--hk-font-serif);
      font-size: 1.15rem;
      font-weight: 700;
      color: var(--hk-text);
      text-decoration: none;
    }
    .links { display: flex; gap: 1.75rem; margin-left: auto; }
    .links a, .login {
      font-family: var(--hk-font-sans);
      font-size: 0.8rem;
      color: var(--hk-text-muted);
      text-decoration: none;
    }
    .links a:hover, .login:hover, .login.active { color: var(--hk-text); }
    .actions { display: flex; align-items: center; gap: 1.1rem; margin-left: 1.5rem; }
    .join {
      padding: 0.45rem 0.9rem;
      font-family: var(--hk-font-sans);
      font-size: 0.75rem;
      font-weight: 600;
      color: #fff;
      background: var(--hk-primary);
      border-radius: var(--hk-radius);
      text-decoration: none;
    }
    .join:hover { background: var(--hk-primary-hover); }
    @media (max-width: 720px) {
      .links { display: none; }
      .actions { margin-left: auto; }
    }
  `
})
export class AuthNavbarComponent {}
