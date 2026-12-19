import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormGroup } from '@angular/forms';

/** Message lisible à partir d'une erreur HTTP (StandardResponse du backend si disponible). */
export function extractErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Unable to reach the server. Check your connection.';
    if (error.status === 413) return 'The file is too large.';
    const message = error.error?.message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

/**
 * Reporte les erreurs de validation du backend ({ champ: message }) sur les contrôles du formulaire.
 * Le message est stocké sous la clé `server` : <control>.errors?.['server'].
 */
export function applyServerErrors(form: FormGroup, error: unknown): boolean {
  if (!(error instanceof HttpErrorResponse)) return false;
  const errors = error.error?.errors;
  if (!errors || typeof errors !== 'object') return false;

  let applied = false;
  for (const [field, message] of Object.entries(errors as Record<string, string>)) {
    const control: AbstractControl | null = form.get(field);
    if (control) {
      control.setErrors({ ...(control.errors ?? {}), server: message });
      control.markAsTouched();
      applied = true;
    }
  }
  return applied;
}
