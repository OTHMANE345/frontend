import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },

  // Pages d'authentification (login, register, verify-otp) — lazy loading
  { path: '', loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES) },

  // Anciennes pages (src/app/pages)
  { path: 'home', loadComponent: () => import('./pages/home/home.component').then((m) => m.HomeComponent) },
  { path: 'productCards', loadComponent: () => import('./pages/product-cards/product-cards.component').then((m) => m.ProductCardsComponent) },
  { path: 'table', loadComponent: () => import('./pages/table/table.component').then((m) => m.TableComponent) },
  { path: 'nav', loadComponent: () => import('./pages/navbar-sidebar/navbar-sidebar.component').then((m) => m.NavbarSidebarComponent) },
  // '/login' est maintenant la nouvelle page auth → l'ancienne est sur '/old-login'
  { path: 'old-login', loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent) },

  { path: '**', redirectTo: 'login' }
];
