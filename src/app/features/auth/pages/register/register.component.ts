import { Component, inject } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { AuthShellComponent } from '../../components/auth-shell/auth-shell.component';
import { CustomButtonComponent } from '../../../../shared/custom-components/custom-button/custom-button.component';
import { CustomInputComponent } from '../../../../shared/custom-components/custom-input/custom-input.component';
import { CustomAlertComponent } from '../../../../shared/custom-components/custom-alert/custom-alert.component';

/** Validateur de groupe : password === confirmPassword */
const passwordsMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const password = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? { passwordMismatch: true } : null;
};

type AccountType = 'home' | 'professional';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    AuthShellComponent,
    CustomButtonComponent,
    CustomInputComponent,
    CustomAlertComponent
  ],
  templateUrl: './register.component.html',
  styleUrls: ['../../styles/auth-form.css', './register.component.css']
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);

  isLoading = false;
  errorMessage: string | null = null;
  infoMessage: string | null = null;

  readonly accountTypes: { value: AccountType; label: string }[] = [
    { value: 'home', label: 'Home Chef' },
    { value: 'professional', label: 'Professional' }
  ];

  form = this.fb.nonNullable.group(
    {
      // Choix visuel du design — pas encore envoyé au backend (aucun champ côté API).
      accountType: ['home' as AccountType],
      fullName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]]
    },
    { validators: passwordsMatch }
  );

  get fullNameError(): string | null {
    const c = this.form.controls.fullName;
    return c.touched && c.invalid ? 'Please enter your full name.' : null;
  }

  get emailError(): string | null {
    const c = this.form.controls.email;
    if (!c.touched || c.valid) return null;
    return c.hasError('required') ? 'Email is required.' : 'Please enter a valid email address.';
  }

  get passwordError(): string | null {
    const c = this.form.controls.password;
    return c.touched && c.invalid ? 'At least 8 characters.' : null;
  }

  get confirmPasswordError(): string | null {
    const c = this.form.controls.confirmPassword;
    if (!c.touched) return null;
    if (c.hasError('required')) return 'Please confirm your password.';
    return this.form.hasError('passwordMismatch') ? 'Passwords do not match.' : null;
  }

  selectAccountType(type: AccountType): void {
    this.form.controls.accountType.setValue(type);
  }

  onSocialSignUp(provider: string): void {
    this.infoMessage = `Sign up with ${provider} is coming soon.`;
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    this.errorMessage = null;
    this.infoMessage = null;
    const { fullName, email, password } = this.form.getRawValue();

    this.authService
      .register({ fullName: fullName.trim(), email: email.trim(), password })
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: () => this.router.navigate(['/verify-otp'], { queryParams: { email: email.trim() } }),
        error: (err: HttpErrorResponse) => {
          this.errorMessage = err.error?.message || 'Something went wrong while creating your account.';
        }
      });
  }
}
