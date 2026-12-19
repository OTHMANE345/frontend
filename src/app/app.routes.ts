import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Page d'accueil publique
  {
    path: '',
    pathMatch: 'full',
    title: 'Heirloom Kitchen - Moroccan recipes, step by step',
    loadComponent: () => import('./features/landing/landing.component').then((m) => m.LandingComponent)
  },

  // Pages d'authentification (login, register, verify-otp) — lazy loading
  { path: '', loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES) },

  // Anciennes pages (src/app/pages)
  { path: 'home', loadComponent: () => import('./pages/home/home.component').then((m) => m.HomeComponent) },
  { path: 'productCards', loadComponent: () => import('./pages/product-cards/product-cards.component').then((m) => m.ProductCardsComponent) },
  { path: 'table', loadComponent: () => import('./pages/table/table.component').then((m) => m.TableComponent) },
  { path: 'nav', loadComponent: () => import('./pages/navbar-sidebar/navbar-sidebar.component').then((m) => m.NavbarSidebarComponent) },
  // '/login' est maintenant la nouvelle page auth → l'ancienne est sur '/old-login'
  { path: 'old-login', loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent) },

  // Pages connectées affichées dans la mise en page "Studio" (barre latérale)
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/cookbook/components/studio-shell/studio-shell.component').then((m) => m.StudioShellComponent),
    children: [
      // Chef : création, étapes, liste et détail de SES cookbooks
      { path: 'cookbooks', loadChildren: () => import('./features/cookbook/cookbook.routes').then((m) => m.COOKBOOK_ROUTES) },
      // Lecteur : catalogue des cookbooks publiés
      {
        path: 'explore',
        title: 'Explore Recipes - Heirloom Kitchen',
        loadComponent: () => import('./features/reader/pages/explore/explore.component').then((m) => m.ExploreComponent)
      },
      {
        path: 'books/:id',
        title: 'Cookbook - Heirloom Kitchen',
        loadComponent: () =>
          import('./features/reader/pages/book-detail/book-detail.component').then((m) => m.BookDetailComponent)
      },
      // Lecteur : garde-manger, recettes recommandées et liste de courses
      {
        path: 'kitchen',
        title: 'Kitchen Intelligence - Heirloom Kitchen',
        loadComponent: () => import('./features/kitchen/pages/kitchen/kitchen.component').then((m) => m.KitchenComponent)
      }
    ]
  },

  // Lecteur : Cooking Mode plein écran
  {
    path: 'cook',
    canActivate: [authGuard],
    loadChildren: () => import('./features/reader/reader.routes').then((m) => m.COOKING_ROUTES)
  },

  { path: '**', redirectTo: '' }
];
