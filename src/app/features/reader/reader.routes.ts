import { Routes } from '@angular/router';

/** Cooking Mode (plein écran, hors du StudioShell). */
export const COOKING_ROUTES: Routes = [
  {
    path: ':id',
    title: 'Cooking Mode - Heirloom Kitchen',
    loadComponent: () => import('./pages/cooking-mode/cooking-mode.component').then((m) => m.CookingModeComponent)
  },
  {
    path: ':id/done',
    title: 'Bon appétit! - Heirloom Kitchen',
    loadComponent: () => import('./pages/cooking-done/cooking-done.component').then((m) => m.CookingDoneComponent)
  }
];
