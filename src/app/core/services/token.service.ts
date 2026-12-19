import { Injectable } from '@angular/core';
import { AuthResponse } from '../../features/auth/models/auth.model';

/**
 * Stocke le JWT et les infos de l'utilisateur connecté.
 * - "Keep me signed in" coché  -> localStorage   (survit à la fermeture du navigateur)
 * - sinon                      -> sessionStorage (effacé à la fermeture de l'onglet)
 */
@Injectable({ providedIn: 'root' })
export class TokenService {
  private readonly TOKEN_KEY = 'cookbook_jwt_token';
  private readonly USER_KEY = 'cookbook_user_meta';

  saveAuthData(authData: AuthResponse, rememberMe = true): void {
    this.clear();
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem(this.TOKEN_KEY, authData.token);
    storage.setItem(this.USER_KEY, JSON.stringify(authData));
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY) ?? sessionStorage.getItem(this.TOKEN_KEY);
  }

  getUser(): AuthResponse | null {
    const raw = localStorage.getItem(this.USER_KEY) ?? sessionStorage.getItem(this.USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthResponse;
    } catch {
      return null;
    }
  }

  clear(): void {
    for (const storage of [localStorage, sessionStorage]) {
      storage.removeItem(this.TOKEN_KEY);
      storage.removeItem(this.USER_KEY);
    }
  }

  /** Vérifie la présence du token ET sa date d'expiration (claim `exp` du JWT). */
  hasValidToken(): boolean {
    const token = this.getToken();
    if (!token) return false;
    try {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64));
      return typeof payload.exp !== 'number' || payload.exp * 1000 > Date.now();
    } catch {
      return false;
    }
  }
}
