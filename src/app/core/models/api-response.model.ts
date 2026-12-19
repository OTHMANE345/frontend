/** Enveloppe générique renvoyée par toutes les API du backend (StandardResponse côté Spring). */
export interface StandardResponse<T> {
  data: T;
  success: boolean;
  message: string;
  errors: Record<string, string> | string | null;
  httpStatus: string;
}
