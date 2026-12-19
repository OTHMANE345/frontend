import { Component, DestroyRef, Input, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize, interval, take } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { AuthShellComponent } from '../../components/auth-shell/auth-shell.component';
import { CustomButtonComponent } from '../../../../shared/custom-components/custom-button/custom-button.component';
import { CustomInputComponent } from '../../../../shared/custom-components/custom-input/custom-input.component';
import { CustomAlertComponent } from '../../../../shared/custom-components/custom-alert/custom-alert.component';

const RESEND_DELAY_SECONDS = 60;

@Component({
  selector: 'app-verify-otp',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AuthShellComponent,
    CustomButtonComponent,
    CustomInputComponent,
    CustomAlertComponent
  ],
  templateUrl: './verify-otp.component.html',
  styleUrls: ['../../styles/auth-form.css', './verify-otp.component.css']
})
export class VerifyOtpComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  /** Query params (?email=...&from=login) liés automatiquement via withComponentInputBinding(). */
  @Input() email = '';
  @Input() from = '';

  isLoading = false;
  isResending = false;
  errorMessage: string | null = null;
  successMessage: string | null = null;
  countdown = 0;

  otpForm = this.fb.nonNullable.group({
    otpCode: ['', [Validators.required, Validators.pattern(/^[0-9]{6}$/)]]
  });

  get otpError(): string | null {
    const c = this.otpForm.controls.otpCode;
    return c.touched && c.invalid ? 'The code must contain exactly 6 digits.' : null;
  }

  ngOnInit(): void {
    if (!this.email) {
      this.router.navigate(['/register']);
      return;
    }
    // Après une inscription, un code vient d'être envoyé : on attend avant d'autoriser un renvoi.
    // Depuis le login (compte non activé), on peut renvoyer un code tout de suite.
    if (this.from !== 'login') {
      this.startCountdown();
    }
  }

  onSubmit(): void {
    if (this.otpForm.invalid) {
      this.otpForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;

    this.authService
      .verifyOtp({ email: this.email, otpCode: this.otpForm.controls.otpCode.value })
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: () => this.router.navigate(['/explore']),
        error: (err: HttpErrorResponse) => {
          this.errorMessage = err.error?.message || 'Invalid or expired code.';
        }
      });
  }

  onResendOtp(): void {
    if (this.countdown > 0 || this.isResending) return;

    this.isResending = true;
    this.errorMessage = null;
    this.successMessage = null;

    this.authService
      .resendOtp({ email: this.email })
      .pipe(finalize(() => (this.isResending = false)))
      .subscribe({
        next: (res) => {
          this.successMessage = res.message || 'A new code has been sent to your email.';
          this.startCountdown();
        },
        error: (err: HttpErrorResponse) => {
          this.errorMessage = err.error?.message || 'Unable to send a new code right now.';
        }
      });
  }

  /** Compte à rebours avec RxJS : se désabonne automatiquement quand le composant est détruit. */
  private startCountdown(): void {
    this.countdown = RESEND_DELAY_SECONDS;
    interval(1000)
      .pipe(take(RESEND_DELAY_SECONDS), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.countdown--);
  }
}
