import { CanDeactivateFn } from '@angular/router';

/** À implémenter par les pages contenant un formulaire non sauvegardé. */
export interface HasPendingChanges {
  hasPendingChanges(): boolean;
}

/** Demande confirmation avant de quitter une page qui contient des modifications non enregistrées. */
export const pendingChangesGuard: CanDeactivateFn<HasPendingChanges> = (component) =>
  !component.hasPendingChanges() || confirm('You have unsaved changes. Leave this page anyway?');
