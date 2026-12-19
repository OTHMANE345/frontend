import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TokenService } from '../services/token.service';

/**
 * - Ajoute le header Authorization uniquement pour les appels vers NOTRE API
 *   (on n'envoie jamais le JWT à un domaine tiers).
 * - Si l'API répond 401 (token expiré / invalide), on déconnecte l'utilisateur.
 */
export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const tokenService = inject(TokenService);
  const router = inject(Router);
  const token = tokenService.getToken();
  const isApiCall = req.url.startsWith(environment.apiUrl);
  const isAuthCall = req.url.startsWith(`${environment.apiUrl}/auth`);

  if (token && isApiCall && !isAuthCall) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && isApiCall && !isAuthCall) {
        tokenService.clear();
        router.navigate(['/login']);
      }
      return throwError(() => error);
    })
  );
};
