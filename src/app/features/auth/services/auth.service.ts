import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { StandardResponse } from '../../../core/models/api-response.model';
import { TokenService } from '../../../core/services/token.service';
import {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  ResendOtpRequest,
  VerifyOtpRequest
} from '../models/auth.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private tokenService = inject(TokenService);

  private readonly API_URL = `${environment.apiUrl}/auth`;

  /** Utilisateur connecté (signal = état réactif). */
  readonly currentUser = signal<AuthResponse | null>(this.tokenService.getUser());

  register(payload: RegisterRequest): Observable<StandardResponse<string>> {
    return this.http.post<StandardResponse<string>>(`${this.API_URL}/register`, payload);
  }

  verifyOtp(payload: VerifyOtpRequest): Observable<StandardResponse<AuthResponse>> {
    return this.http
      .post<StandardResponse<AuthResponse>>(`${this.API_URL}/verify-otp`, payload)
      .pipe(tap((res) => res.data && this.handleAuthenticationSuccess(res.data, true)));
  }

  resendOtp(payload: ResendOtpRequest): Observable<StandardResponse<string>> {
    return this.http.post<StandardResponse<string>>(`${this.API_URL}/resend-otp`, payload);
  }

  login(payload: LoginRequest, rememberMe = false): Observable<StandardResponse<AuthResponse>> {
    return this.http
      .post<StandardResponse<AuthResponse>>(`${this.API_URL}/login`, payload)
      .pipe(tap((res) => res.data && this.handleAuthenticationSuccess(res.data, rememberMe)));
  }

  logout(): void {
    this.tokenService.clear();
    this.currentUser.set(null);
    this.router.navigate(['/login']);
  }

  isAuthenticated(): boolean {
    return this.tokenService.hasValidToken();
  }

  private handleAuthenticationSuccess(data: AuthResponse, rememberMe: boolean): void {
    this.tokenService.saveAuthData(data, rememberMe);
    this.currentUser.set(data);
  }
}
