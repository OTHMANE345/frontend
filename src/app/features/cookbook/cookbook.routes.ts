import { Routes } from '@angular/router';
import { pendingChangesGuard } from '../../core/guards/pending-changes.guard';

/** Routes "Publisher Studio" (chargées à la demande, affichées dans le StudioShell — voir app.routes.ts). */
export const COOKBOOK_ROUTES: Routes = [
  {
    path: '',
    title: 'My Cookbooks - Publisher Studio',
    loadComponent: () => import('./pages/cookbook-list/cookbook-list.component').then((m) => m.CookbookListComponent)
  },
  {
    path: 'new',
    title: 'Publish New Cookbook - Publisher Studio',
    canDeactivate: [pendingChangesGuard],
    loadComponent: () =>
      import('./pages/cookbook-create/cookbook-create.component').then((m) => m.CookbookCreateComponent)
  },
  {
    path: ':id',
    title: 'Cookbook - Publisher Studio',
    loadComponent: () =>
      import('./pages/cookbook-detail/cookbook-detail.component').then((m) => m.CookbookDetailComponent)
  },
  {
    path: ':id/steps',
    title: 'Cooking Steps - Publisher Studio',
    canDeactivate: [pendingChangesGuard],
    loadComponent: () =>
      import('./pages/cookbook-steps/cookbook-steps.component').then((m) => m.CookbookStepsComponent)
  }
];
