import { Routes } from '@angular/router';

/** Routes de la fonctionnalité "auth", chargées à la demande (lazy loading). */
export const AUTH_ROUTES: Routes = [
  {
    path: 'login',
    title: 'Login - Heirloom Kitchen',
    loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent)
  },
  {
    path: 'register',
    title: 'Sign Up - Heirloom Kitchen',
    loadComponent: () => import('./pages/register/register.component').then((m) => m.RegisterComponent)
  },
  {
    path: 'verify-otp',
    title: 'Verify your email - Heirloom Kitchen',
    loadComponent: () => import('./pages/verify-otp/verify-otp.component').then((m) => m.VerifyOtpComponent)
  }
];
