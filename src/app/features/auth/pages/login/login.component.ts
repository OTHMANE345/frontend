import { Component, Input, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { AuthShellComponent } from '../../components/auth-shell/auth-shell.component';
import { CustomButtonComponent } from '../../../../shared/custom-components/custom-button/custom-button.component';
import { CustomInputComponent } from '../../../../shared/custom-components/custom-input/custom-input.component';
import { CustomAlertComponent } from '../../../../shared/custom-components/custom-alert/custom-alert.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AuthShellComponent,
    CustomButtonComponent,
    CustomInputComponent,
    CustomAlertComponent
  ],
  templateUrl: './login.component.html',
  styleUrls: ['../../styles/auth-form.css', './login.component.css']
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);

  /** Rempli automatiquement depuis l'URL (?returnUrl=...) grâce à withComponentInputBinding(). */
  @Input() returnUrl = '/explore';

  isLoading = false;
  errorMessage: string | null = null;
  infoMessage: string | null = null;

  loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
    rememberMe: [false]
  });

  get emailError(): string | null {
    const c = this.loginForm.controls.email;
    if (!c.touched || c.valid) return null;
    return c.hasError('required') ? 'Email is required.' : 'Please enter a valid email address.';
  }

  get passwordError(): string | null {
    const c = this.loginForm.controls.password;
    return c.touched && c.invalid ? 'Password is required.' : null;
  }

  onForgotPassword(): void {
    this.infoMessage = 'Password recovery is coming soon.';
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;
    this.infoMessage = null;
    const { email, password, rememberMe } = this.loginForm.getRawValue();

    this.authService
      .login({ email, password }, rememberMe)
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: () => this.router.navigateByUrl(this.returnUrl || '/explore'),
        error: (err: HttpErrorResponse) => {
          // Compte non activé -> on renvoie vers la saisie du code OTP
          if (err.status === 403) {
            this.router.navigate(['/verify-otp'], { queryParams: { email, from: 'login' } });
            return;
          }
          this.errorMessage = err.error?.message || 'Unable to sign in. Please try again.';
        }
      });
  }
}
